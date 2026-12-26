'use strict';

const { execFile, spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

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

function allocateEphemeralPort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = addr && typeof addr === 'object' ? addr.port : 0;
      srv.close((closeErr) => {
        if (closeErr) {
          reject(closeErr);
          return;
        }
        if (!port || port <= 0) {
          reject(new Error('Could not allocate an ephemeral loopback port'));
          return;
        }
        resolve(port);
      });
    });
  });
}

function isPortAvailable(port) {
  return new Promise((resolve) => {
    if (!Number.isInteger(port) || port <= 0 || port > 65535) {
      resolve(false);
      return;
    }
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.listen(port, '127.0.0.1', () => {
      srv.close(() => resolve(true));
    });
  });
}

function timingSafeStringEqual(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (!sa || !sb) return false;
  const ba = Buffer.from(sa, 'utf8');
  const bb = Buffer.from(sb, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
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

function pingLocalHttp(url, timeoutMs = 1500, headers = {}) {
  const started = Date.now();
  return new Promise((resolve) => {
    try {
      const req = http.get(url, { headers }, (res) => {
        const chunks = [];
        let total = 0;
        res.on('data', (chunk) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (total < 16_384) {
            chunks.push(buf);
            total += buf.length;
          }
        });
        res.on('end', () => {
          let body = null;
          try {
            body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch {
            body = null;
          }
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            statusCode: res.statusCode || 0,
            latencyMs: Math.max(1, Date.now() - started),
            body,
          });
        });
      });
      req.on('error', () => resolve({ ok: false, statusCode: 0, latencyMs: null, body: null }));
      req.setTimeout(timeoutMs, () => {
        req.destroy();
        resolve({ ok: false, statusCode: 0, latencyMs: null, body: null });
      });
    } catch {
      resolve({ ok: false, statusCode: 0, latencyMs: null, body: null });
    }
  });
}

function terminateChildProcess(child, timeoutMs = 2500) {
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    let forceKillTimer = null;
    let hardDeadlineTimer = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (forceKillTimer) {
        clearTimeout(forceKillTimer);
        forceKillTimer = null;
      }
      if (hardDeadlineTimer) {
        clearTimeout(hardDeadlineTimer);
        hardDeadlineTimer = null;
      }
      child.removeListener('exit', finish);
      child.removeListener('close', finish);
      resolve();
    };

    child.once('exit', finish);
    child.once('close', finish);

    try {
      child.kill('SIGTERM');
    } catch {
      finish();
      return;
    }

    forceKillTimer = setTimeout(() => {
      forceKillTimer = null;
      if (child.exitCode === null && child.signalCode === null) {
        try {
          child.kill('SIGKILL');
        } catch {
          finish();
          return;
        }
        hardDeadlineTimer = setTimeout(finish, 500);
      } else {
        finish();
      }
    }, Math.max(100, timeoutMs));
  });
}

/**
 * Manages local Antigravity discovery & optional read-only Python SDK bridge sidecar
 * (`scripts/antigravity-tutor-bridge.py`) running strictly inside an isolated sandbox folder
 * on a dynamically allocated ephemeral loopback port with fail-closed token + nonce verification.
 */
function createAiTutorBridge({
  userDataDir,
  scriptPath,
  bridgeToken = '',
  getAllowedOrigin = () => '',
  runtimeStateFile = '',
  startTimeoutMs = 6000,
  stopTimeoutMs = 2500,
  spawnImpl = spawn,
  checkCommandOkImpl = checkCommandOk,
  allocatePortImpl = allocateEphemeralPort,
  isPortAvailableImpl = isPortAvailable,
} = {}) {
  const sandboxDir = path.join(userDataDir, 'tutor-sandbox');
  const effectiveStateFile =
    runtimeStateFile || path.join(userDataDir, 'auth-data', 'ai-bridge-runtime.json');

  let bridgeProc = null;
  let startPromise = null;
  let sessionToken =
    typeof bridgeToken === 'string' && bridgeToken.trim().length >= 32
      ? bridgeToken.trim()
      : crypto.randomBytes(32).toString('hex');
  let activePort = null;
  let activeNonce = null;
  let reservedPort = null;

  function writeRuntimeState(url, token) {
    try {
      fs.mkdirSync(path.dirname(effectiveStateFile), { recursive: true, mode: 0o700 });
      const tmp = `${effectiveStateFile}.${process.pid}.tmp`;
      fs.writeFileSync(
        tmp,
        JSON.stringify({ url, token, updatedAt: new Date().toISOString() }),
        { encoding: 'utf8', mode: 0o600 }
      );
      fs.renameSync(tmp, effectiveStateFile);
    } catch {
      // Non-fatal: embedded server also receives env vars at startup
    }
  }

  function clearRuntimeState() {
    try {
      if (effectiveStateFile && fs.existsSync(effectiveStateFile)) {
        fs.unlinkSync(effectiveStateFile);
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  function isManagedRunning() {
    return Boolean(
      bridgeProc &&
        !bridgeProc.killed &&
        bridgeProc.exitCode === null &&
        bridgeProc.signalCode === null &&
        activePort
    );
  }

  async function verifyManagedHealth(port, expectedNonce, timeoutMs = 800) {
    // Challenge-response HMAC proof: NEVER send sessionToken in plaintext during /health probes
    // so even a port-squatting race can never observe WORDNEST_BRIDGE_TOKEN (T8-07).
    const challenge = crypto.randomBytes(16).toString('hex');
    const ping = await pingLocalHttp(`http://127.0.0.1:${port}/health`, timeoutMs, {
      'X-WordNest-Challenge': challenge,
    });
    if (!ping.ok || !ping.body || typeof ping.body !== 'object') {
      return { ok: false, latencyMs: null };
    }
    const expectedProof = crypto
      .createHmac('sha256', sessionToken)
      .update(`${expectedNonce}:${challenge}`)
      .digest('hex');
    const validIdentity =
      ping.body.ok === true &&
      ping.body.service === 'wordnest-antigravity-tutor-bridge' &&
      ping.body.tokenProtected === true &&
      timingSafeStringEqual(ping.body.proof, expectedProof);
    return {
      ok: validIdentity,
      latencyMs: validIdentity ? ping.latencyMs : null,
    };
  }

  async function prepareBridgeConfig() {
    if (!reservedPort || !(await isPortAvailableImpl(reservedPort))) {
      reservedPort = await allocatePortImpl();
    }
    return {
      port: reservedPort,
      url: `http://127.0.0.1:${reservedPort}`,
      token: sessionToken,
    };
  }

  function getBridgeRuntimeEnv() {
    const port = activePort || reservedPort;
    if (!port) {
      return {};
    }
    const url = `http://127.0.0.1:${port}`;
    return {
      WORDNEST_AI_BRIDGE_URL: url,
      WORDNEST_AI_BRIDGE_TOKEN: sessionToken,
      WORDNEST_BRIDGE_TOKEN: sessionToken,
    };
  }

  async function detectEnvironment() {
    const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
    const managedRunning = isManagedRunning();
    const [cliOk, sdkOk, bridgeHealth, ollamaPing] = await Promise.all([
      checkCommandOkImpl('agy', ['--version']),
      checkCommandOkImpl(pyCmd, ['-c', 'import google.antigravity']),
      managedRunning && activePort && activeNonce
        ? verifyManagedHealth(activePort, activeNonce, 1500)
        : Promise.resolve({ ok: false, latencyMs: null }),
      pingLocalHttp('http://127.0.0.1:11434/v1/models'),
    ]);

    return {
      checkedAt: new Date().toISOString(),
      antigravityCliInstalled: cliOk,
      antigravitySdkInstalled: sdkOk,
      antigravityBridgeReachable: bridgeHealth.ok,
      localOpenAiReachable: ollamaPing.ok,
      bridgeRunningManaged: managedRunning && bridgeHealth.ok,
      bridgePort: managedRunning ? activePort : null,
      bridgeUrl: managedRunning && activePort ? `http://127.0.0.1:${activePort}` : null,
      latencyMs: bridgeHealth.ok ? bridgeHealth.latencyMs : ollamaPing.latencyMs,
    };
  }

  async function startBridgeInternal() {
    // Only reuse our own managed sidecar after verifying its token & per-spawn nonce.
    // Never trust an unknown third-party process listening on a hardcoded port!
    if (isManagedRunning() && activePort && activeNonce) {
      const existing = await verifyManagedHealth(activePort, activeNonce, 800);
      if (existing.ok) {
        return {
          ok: true,
          alreadyRunning: true,
          port: activePort,
          url: `http://127.0.0.1:${activePort}`,
        };
      }
      await stopBridge();
    }

    if (!scriptPath || !fs.existsSync(scriptPath)) {
      return { ok: false, error: 'Không tìm thấy tệp antigravity-tutor-bridge.py.' };
    }

    const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
    const hasSdk = await checkCommandOkImpl(pyCmd, ['-c', 'import google.antigravity']);
    if (!hasSdk) {
      return {
        ok: false,
        error: 'Máy chưa cài Antigravity Python SDK. Chạy: pip install google-antigravity',
      };
    }

    // Prefer our pre-reserved ephemeral port if still free so embedded Next.js env matches;
    // otherwise allocate a brand-new ephemeral port on 127.0.0.1.
    let targetPort = reservedPort;
    if (!targetPort || !(await isPortAvailableImpl(targetPort))) {
      targetPort = await allocatePortImpl();
    }

    fs.mkdirSync(sandboxDir, { recursive: true, mode: 0o700 });
    const spawnNonce = crypto.randomBytes(16).toString('hex');
    const allowedOrigin = String((typeof getAllowedOrigin === 'function' ? getAllowedOrigin() : '') || '').trim();

    const child = spawnImpl(pyCmd, [scriptPath, '--port', String(targetPort)], {
      cwd: sandboxDir,
      windowsHide: true,
      env: buildMinimalPythonEnv({
        PORT: String(targetPort),
        WORDNEST_BRIDGE_TOKEN: sessionToken,
        WORDNEST_BRIDGE_NONCE: spawnNonce,
        WORDNEST_BRIDGE_ALLOWED_ORIGIN: allowedOrigin,
      }),
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    bridgeProc = child;
    activePort = targetPort;
    activeNonce = spawnNonce;

    let stderrBuf = '';
    child.stderr?.on('data', (chunk) => {
      stderrBuf = (stderrBuf + chunk.toString()).slice(-1500);
    });
    child.on('exit', () => {
      if (bridgeProc === child) {
        bridgeProc = null;
        activePort = null;
        activeNonce = null;
        clearRuntimeState();
      }
    });

    // Wait up to startTimeoutMs for OUR bridge /health to respond with matching token + spawnNonce
    const deadline = Date.now() + Math.max(200, startTimeoutMs);
    while (Date.now() < deadline) {
      if (bridgeProc !== child || child.exitCode !== null || child.signalCode !== null) {
        await stopBridge();
        return {
          ok: false,
          error: `Cầu nối Antigravity dừng sớm: ${stderrBuf || 'unknown error'}`,
        };
      }
      const ping = await verifyManagedHealth(targetPort, spawnNonce, 600);
      if (ping.ok) {
        const url = `http://127.0.0.1:${targetPort}`;
        writeRuntimeState(url, sessionToken);
        return { ok: true, port: targetPort, url, latencyMs: ping.latencyMs };
      }
      await new Promise((r) => setTimeout(r, 200));
    }

    await stopBridge();
    return { ok: false, error: 'Cầu nối Antigravity không xác thực được health/nonce hoặc quá thời gian chờ.' };
  }

  function startBridge() {
    if (startPromise) return startPromise;
    startPromise = startBridgeInternal().finally(() => {
      startPromise = null;
    });
    return startPromise;
  }

  async function stopBridge() {
    const child = bridgeProc;
    bridgeProc = null;
    activePort = null;
    activeNonce = null;
    clearRuntimeState();
    if (child) {
      await terminateChildProcess(child, stopTimeoutMs);
    }
    return { ok: true };
  }

  function getSessionToken() {
    return sessionToken;
  }

  function getActivePort() {
    return activePort;
  }

  return {
    prepareBridgeConfig,
    getBridgeRuntimeEnv,
    detectEnvironment,
    startBridge,
    stopBridge,
    getSessionToken,
    getActivePort,
  };
}

module.exports = {
  allocateEphemeralPort,
  createAiTutorBridge,
  terminateChildProcess,
};
