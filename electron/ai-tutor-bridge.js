'use strict';

const { execFile, spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const DEFAULT_BRIDGE_PORT = 41938;

function buildMinimalPythonEnv(extra = {}) {
  const allowKeys = [
    'PATH',
    'HOME',
    'USER',
    'USERPROFILE',
    'APPDATA',
    'LOCALAPPDATA',
    'SYSTEMROOT',
    'WINDIR',
    'TEMP',
    'TMP',
    'TMPDIR',
    'LANG',
    'LC_ALL',
    'LC_CTYPE',
    'VIRTUAL_ENV',
    'CONDA_PREFIX',
    'PYTHONPATH',
    'SSL_CERT_FILE',
    'REQUESTS_CA_BUNDLE',
  ];
  const env = { PYTHONUNBUFFERED: '1' };
  for (const k of allowKeys) {
    if (typeof process.env[k] === 'string') {
      env[k] = process.env[k];
    }
  }
  return { ...env, ...extra };
}

function checkCommandOk(cmd, args, timeoutMs = 2500) {
  return new Promise((resolve) => {
    try {
      execFile(cmd, args, { timeout: timeoutMs, windowsHide: true }, (err) => {
        resolve(!err);
      });
    } catch {
      resolve(false);
    }
  });
}

function pingLocalHttp(url, timeoutMs = 1500) {
  const started = Date.now();
  return new Promise((resolve) => {
    try {
      const req = http.get(url, (res) => {
        res.resume();
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          latencyMs: Math.max(1, Date.now() - started),
        });
      });
      req.on('error', () => resolve({ ok: false, latencyMs: null }));
      req.setTimeout(timeoutMs, () => {
        req.destroy();
        resolve({ ok: false, latencyMs: null });
      });
    } catch {
      resolve({ ok: false, latencyMs: null });
    }
  });
}

/**
 * Manages local Antigravity discovery & optional read-only Python SDK bridge sidecar
 * (`scripts/antigravity-tutor-bridge.py`) running strictly inside an isolated sandbox folder.
 */
function createAiTutorBridge({ userDataDir, scriptPath, bridgeToken = '' }) {
  const sandboxDir = path.join(userDataDir, 'tutor-sandbox');
  let bridgeProc = null;
  let startPromise = null;
  let sessionToken = bridgeToken || '';

  async function detectEnvironment() {
    const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
    const [cliOk, sdkOk, bridgePing, ollamaPing] = await Promise.all([
      checkCommandOk('agy', ['--version']),
      checkCommandOk(pyCmd, ['-c', 'import google.antigravity']),
      pingLocalHttp(`http://127.0.0.1:${DEFAULT_BRIDGE_PORT}/health`),
      pingLocalHttp('http://127.0.0.1:11434/v1/models'),
    ]);

    return {
      checkedAt: new Date().toISOString(),
      antigravityCliInstalled: cliOk,
      antigravitySdkInstalled: sdkOk,
      antigravityBridgeReachable: bridgePing.ok,
      localOpenAiReachable: ollamaPing.ok,
      bridgeRunningManaged: Boolean(bridgeProc && !bridgeProc.killed && bridgeProc.exitCode === null),
      bridgePort: DEFAULT_BRIDGE_PORT,
      latencyMs: bridgePing.ok ? bridgePing.latencyMs : ollamaPing.latencyMs,
    };
  }

  async function startBridgeInternal() {
    const existing = await pingLocalHttp(`http://127.0.0.1:${DEFAULT_BRIDGE_PORT}/health`, 800);
    if (existing.ok) {
      return { ok: true, alreadyRunning: true, port: DEFAULT_BRIDGE_PORT };
    }

    if (!scriptPath || !fs.existsSync(scriptPath)) {
      return { ok: false, error: 'Không tìm thấy tệp antigravity-tutor-bridge.py.' };
    }

    const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
    const hasSdk = await checkCommandOk(pyCmd, ['-c', 'import google.antigravity']);
    if (!hasSdk) {
      return {
        ok: false,
        error: 'Máy chưa cài Antigravity Python SDK. Chạy: pip install google-antigravity',
      };
    }

    fs.mkdirSync(sandboxDir, { recursive: true });
    if (!sessionToken) {
      sessionToken = crypto.randomBytes(24).toString('hex');
    }

    const child = spawn(pyCmd, [scriptPath, '--port', String(DEFAULT_BRIDGE_PORT)], {
      cwd: sandboxDir,
      windowsHide: true,
      env: buildMinimalPythonEnv({
        WORDNEST_BRIDGE_TOKEN: sessionToken,
      }),
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    bridgeProc = child;

    let stderrBuf = '';
    child.stderr?.on('data', (chunk) => {
      stderrBuf = (stderrBuf + chunk.toString()).slice(-1500);
    });
    child.on('exit', () => {
      if (bridgeProc === child) {
        bridgeProc = null;
      }
    });

    // Wait up to 6s for bridge /health to respond
    const deadline = Date.now() + 6000;
    while (Date.now() < deadline) {
      if (bridgeProc !== child || child.exitCode !== null) {
        return {
          ok: false,
          error: `Cầu nối Antigravity dừng sớm: ${stderrBuf || 'unknown error'}`,
        };
      }
      const ping = await pingLocalHttp(`http://127.0.0.1:${DEFAULT_BRIDGE_PORT}/health`, 600);
      if (ping.ok) {
        return { ok: true, port: DEFAULT_BRIDGE_PORT, latencyMs: ping.latencyMs };
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    stopBridge();
    return { ok: false, error: 'Cầu nối Antigravity khởi động quá thời gian chờ.' };
  }

  function startBridge() {
    if (startPromise) return startPromise;
    startPromise = startBridgeInternal().finally(() => {
      startPromise = null;
    });
    return startPromise;
  }

  function stopBridge() {
    const child = bridgeProc;
    bridgeProc = null;
    if (child && !child.killed && child.exitCode === null) {
      try {
        child.kill('SIGTERM');
      } catch {
        // Ignore cleanup errors
      }
      const killTimer = setTimeout(() => {
        if (child.exitCode === null && !child.killed) {
          try {
            child.kill('SIGKILL');
          } catch {
            // Ignore cleanup errors
          }
        }
      }, 2000);
      if (typeof killTimer.unref === 'function') {
        killTimer.unref();
      }
    }
    return { ok: true };
  }

  function getSessionToken() {
    return sessionToken;
  }

  return {
    detectEnvironment,
    startBridge,
    stopBridge,
    getSessionToken,
  };
}

module.exports = {
  createAiTutorBridge,
  DEFAULT_BRIDGE_PORT,
};
