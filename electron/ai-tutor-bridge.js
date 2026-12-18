'use strict';

const { execFile, spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const DEFAULT_BRIDGE_PORT = 41938;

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
function createAiTutorBridge({ userDataDir, scriptPath }) {
  const sandboxDir = path.join(userDataDir, 'tutor-sandbox');
  let bridgeProc = null;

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

  async function startBridge() {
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

    bridgeProc = spawn(pyCmd, [scriptPath, '--port', String(DEFAULT_BRIDGE_PORT)], {
      cwd: sandboxDir,
      windowsHide: true,
      env: {
        ...process.env,
        PYTHONUNBUFFERED: '1',
      },
      stdio: ['ignore', 'ignore', 'pipe'],
    });

    let stderrBuf = '';
    bridgeProc.stderr?.on('data', (chunk) => {
      stderrBuf = (stderrBuf + chunk.toString()).slice(-1500);
    });
    bridgeProc.on('exit', () => {
      bridgeProc = null;
    });

    // Wait up to 6s for bridge /health to respond
    const deadline = Date.now() + 6000;
    while (Date.now() < deadline) {
      if (!bridgeProc || bridgeProc.exitCode !== null) {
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

  function stopBridge() {
    if (bridgeProc && !bridgeProc.killed) {
      try {
        bridgeProc.kill('SIGTERM');
      } catch {
        // Ignore cleanup errors
      }
      bridgeProc = null;
    }
    return { ok: true };
  }

  return {
    detectEnvironment,
    startBridge,
    stopBridge,
  };
}

module.exports = {
  createAiTutorBridge,
  DEFAULT_BRIDGE_PORT,
};
