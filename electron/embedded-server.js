'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');
const { terminateChildProcess } = require('./ai-tutor-bridge');
const { resolveEmbeddedNodeExecPath } = require('./self-updater');

// Public Zero-Secret Cloud Gateway URL for packaged Desktop Apps (Mac/Windows/Linux).
// Contains NO secret keys: authentication uses per-user password + HMAC-signed Bearer session
// minted inside Cloudflare Worker, and AI calls are proxied server-side without exposing API keys.
const DEFAULT_CLOUD_GATEWAY_URL = 'https://wordnest-d1-api.wordnest-phatdat.workers.dev';

const RUNTIME_ENV_ALLOWLIST = new Set([
  'WORDNEST_CLOUD_URL',
  'WORDNEST_AUTH_MODE',
  'WORDNEST_APP_URL',
  'NEXT_PUBLIC_APP_URL',
  'WORDNEST_D1_WORKER_URL',
  'WORDNEST_D1_API_SECRET',
  'WORDNEST_SESSION_SECRET',
  'WORDNEST_ADMIN_PASSWORD',
  'GEMINI_API_KEY',
  'TRUSTED_PROXY_HEADER',
]);

function parseRuntimeEnvFile(filePath) {
  const out = {};
  try {
    if (!fs.existsSync(filePath)) return out;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      if (!RUNTIME_ENV_ALLOWLIST.has(key)) continue;
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (val) out[key] = val;
    }
  } catch {
    // Ignore unreadable runtime env file cleanly
  }
  return out;
}

function findFreePort(startPort = 3210, attempts = 0) {
  if (attempts >= 50 || startPort > 65000) {
    return Promise.reject(new Error('Could not find a free local port for WordNest server'));
  }
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', () => {
      findFreePort(startPort + 1, attempts + 1).then(resolve, reject);
    });
    srv.listen(startPort, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function waitForServer(url, timeoutMs = 20000, signal) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    let settled = false;
    let retryTimer = null;
    let activeReq = null;

    const cleanup = () => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (activeReq) {
        try {
          activeReq.destroy();
        } catch {
          // Ignore
        }
        activeReq = null;
      }
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('WordNest local server startup aborted'));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const check = () => {
      if (settled) return;
      const req = http.get(url, (res) => {
        res.resume();
        if (settled) return;
        settled = true;
        activeReq = null;
        cleanup();
        resolve();
      });
      activeReq = req;
      req.on('error', () => {
        if (activeReq === req) activeReq = null;
        if (settled) return;
        if (Date.now() - started > timeoutMs) {
          settled = true;
          cleanup();
          reject(new Error('WordNest local server timed out'));
          return;
        }
        retryTimer = setTimeout(check, 200);
      });
      req.setTimeout(1500, () => {
        req.destroy();
      });
    };
    check();
  });
}

function resolveBootstrapScriptPath({
  isPackaged = false,
  resourcesPath = process.resourcesPath,
  electronDir = __dirname,
} = {}) {
  // Under ELECTRON_RUN_AS_NODE=1, Node does NOT mount Electron's app.asar patch.
  // Packaged builds MUST launch standalone-bootstrap.cjs from resources/ outside app.asar.
  if (isPackaged) {
    if (!resourcesPath) {
      throw new Error('Missing resourcesPath for packaged standalone-bootstrap.cjs');
    }
    return path.join(resourcesPath, 'standalone-bootstrap.cjs');
  }
  return path.join(electronDir, 'standalone-bootstrap.cjs');
}

function createEmbeddedServerManager({
  app,
  projectRootDir = path.join(__dirname, '..'),
  resourcesPath = process.resourcesPath,
  getBridgeRuntimeEnv = () => ({}),
  prepareOfflineSealerBootstrap = null,
  stopTimeoutMs = 2500,
  spawnImpl = spawn,
} = {}) {
  let serverProcess = null;
  let serverStartPromise = null;
  let activeServerUrl = null;
  let activeServerPort = null;
  let isAppQuitting = false;
  let serverCrashRetries = 0;
  let serverStabilityTimer = null;
  let autoRestartTimer = null;

  function getSafeDevUrl() {
    // Security (H-2): Never honor ELECTRON_DEV_URL in packaged production builds,
    // and restrict dev URLs to loopback hosts only so external origins cannot claim privileged IPC.
    if (app.isPackaged) return null;
    const raw = process.env.ELECTRON_DEV_URL;
    if (!raw) return null;
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase();
      if (
        (u.protocol === 'http:' || u.protocol === 'https:') &&
        (host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1')
      ) {
        return u.toString().replace(/\/$/, '');
      }
    } catch {
      // Ignore malformed ELECTRON_DEV_URL
    }
    return null;
  }

  function getAllowedAppOrigin() {
    const target =
      getSafeDevUrl() ||
      activeServerUrl ||
      (activeServerPort ? `http://127.0.0.1:${activeServerPort}` : null);
    if (!target) return null;
    try {
      return new URL(target).origin;
    } catch {
      return null;
    }
  }

  function isTrustedIpcSender(event) {
    const allowedOrigin = getAllowedAppOrigin();
    // Fail-closed: never accept IPC from an unknown/unverified frame or before local origin is known
    if (!allowedOrigin) return false;
    const senderUrl = event?.senderFrame?.url || '';
    if (!senderUrl) return false;
    try {
      return new URL(senderUrl).origin === allowedOrigin;
    } catch {
      return false;
    }
  }

  function loadDesktopRuntimeEnv(userDataDir) {
    const merged = {};
    const candidates = [path.join(userDataDir, 'wordnest.env')];
    if (!app.isPackaged) {
      candidates.unshift(path.join(projectRootDir, '.env.local'));
    }
    for (const candidate of candidates) {
      Object.assign(merged, parseRuntimeEnvFile(candidate));
    }
    // Never override explicit process.env values (preserves test isolation & operator CLI overrides)
    const effective = {};
    for (const [k, v] of Object.entries(merged)) {
      if (process.env[k] === undefined) {
        effective[k] = v;
      }
    }
    return effective;
  }

  async function start() {
    const safeDevUrl = getSafeDevUrl();
    if (safeDevUrl) {
      return safeDevUrl;
    }

    // Reuse the already running embedded server (prevents macOS activate from spawning
    // a second Next.js server on another port and splitting localStorage origins).
    if (activeServerUrl && serverProcess && !serverProcess.killed && serverProcess.exitCode === null) {
      return activeServerUrl;
    }

    // Coalesce concurrent startup calls into one in-flight promise
    if (serverStartPromise) {
      return serverStartPromise;
    }

    serverStartPromise = (async () => {
      const standaloneDir = app.isPackaged
        ? path.join(resourcesPath, 'standalone')
        : path.join(projectRootDir, '.next', 'standalone');
      const serverEntry = path.join(standaloneDir, 'server.js');

      if (!fs.existsSync(serverEntry)) {
        throw new Error(
          `Standalone server not found at ${serverEntry}. Run "npm run build:electron" first.`
        );
      }

      const bootstrapScript = resolveBootstrapScriptPath({
        isPackaged: Boolean(app.isPackaged),
        resourcesPath,
      });

      if (!fs.existsSync(bootstrapScript)) {
        throw new Error(
          `Standalone bootstrap script not found at ${bootstrapScript}. Run "npm run build:electron" / afterPack first.`
        );
      }

      const port = activeServerPort || (await findFreePort(3210));
      activeServerPort = port;
      const url = `http://127.0.0.1:${port}`;

      const userDataDir = app.getPath('userData');
      const desktopRuntimeEnv = loadDesktopRuntimeEnv(userDataDir);
      const explicitLocalMode =
        (process.env.WORDNEST_AUTH_MODE || desktopRuntimeEnv.WORDNEST_AUTH_MODE || '').toLowerCase() ===
          'local_file' || Boolean(process.env.WORDNEST_AUTH_DB_PATH);
      const hasDirectD1 = Boolean(
        (process.env.WORDNEST_D1_WORKER_URL || desktopRuntimeEnv.WORDNEST_D1_WORKER_URL) &&
          (process.env.WORDNEST_D1_API_SECRET || desktopRuntimeEnv.WORDNEST_D1_API_SECRET)
      );
      const defaultCloudEnv =
        !explicitLocalMode && !hasDirectD1
          ? {
              WORDNEST_CLOUD_URL:
                process.env.WORDNEST_CLOUD_URL ||
                desktopRuntimeEnv.WORDNEST_CLOUD_URL ||
                DEFAULT_CLOUD_GATEWAY_URL,
            }
          : {};

      const bridgeEnv =
        typeof getBridgeRuntimeEnv === 'function' ? getBridgeRuntimeEnv() || {} : {};

      // Rotate the offline sealer bridge token BEFORE every child startup or respawn
      // so any orphaned old child immediately receives 401.
      const sealerBootstrap =
        typeof prepareOfflineSealerBootstrap === 'function'
          ? await prepareOfflineSealerBootstrap()
          : null;

      const childEnv = {
        ...desktopRuntimeEnv,
        ...process.env,
        ...defaultCloudEnv,
        ...bridgeEnv,
        ELECTRON_RUN_AS_NODE: '1',
        WORDNEST_ELECTRON_APP: '1',
        NODE_ENV: 'production',
        PORT: String(port),
        HOSTNAME: '127.0.0.1',
        WORDNEST_DATA_DIR: path.join(userDataDir, 'auth-data'),
        WORDNEST_USER_DATA_DIR: userDataDir,
      };
      // Force commercial mode in packaged Desktop builds and strip external exam toggle (COPY-06)
      if (app.isPackaged) {
        childEnv.COMMERCIAL_BUILD = 'true';
        childEnv.NEXT_PUBLIC_COMMERCIAL_BUILD = 'true';
        delete childEnv.NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS;
      }
      // Strictly prohibit sealer token transport via process.env in child process (C4/F6)
      delete childEnv.WORDNEST_OFFLINE_SEALER_TOKEN;
      delete childEnv.WORDNEST_OFFLINE_SEALER_URL;

      // Ignore stdout so an undrained stdout pipe can NEVER deadlock the embedded server.
      // Use stdio[0] ('pipe') for one-time async sealer bootstrap (D11-A / F6 / F7).
      // Use the LSUIElement Helper binary on macOS so no stray black `exec` icon appears in the Dock.
      serverProcess = spawnImpl(resolveEmbeddedNodeExecPath(), [bootstrapScript, serverEntry], {
        cwd: standaloneDir,
        windowsHide: true,
        env: childEnv,
        stdio: ['pipe', 'ignore', 'pipe'],
      });

      if (serverProcess.stdin) {
        // Attach EPIPE-safe error listener BEFORE writing so an early child crash never throws
        serverProcess.stdin.on('error', () => {
          // Ignore EPIPE / ECONNRESET when child exits before reading bootstrap frame
        });
        try {
          if (sealerBootstrap && sealerBootstrap.url && sealerBootstrap.token) {
            serverProcess.stdin.write(
              `${JSON.stringify({
                v: 1,
                url: sealerBootstrap.url,
                token: sealerBootstrap.token,
              })}\n`
            );
          }
          serverProcess.stdin.end();
        } catch {
          // Ignore synchronous stream write error if child exited immediately
        }
      }

      let stderrBuf = '';
      let exitedEarly = null;

      serverProcess.on('exit', (code, signal) => {
        exitedEarly = { code, signal };
        if (serverStabilityTimer) {
          clearTimeout(serverStabilityTimer);
          serverStabilityTimer = null;
        }
        const shouldAutoHeal = Boolean(activeServerUrl || serverCrashRetries > 0);
        activeServerUrl = null;
        serverProcess = null;

        // Auto-heal: if embedded Next.js server ever crashes or drops after laptop sleep/wake,
        // transparently respawn on the exact same port so /api/* routes keep working seamlessly!
        if (shouldAutoHeal && !isAppQuitting && serverCrashRetries < 5) {
          serverCrashRetries++;
          console.warn(
            `[WordNest Server] Exited unexpectedly (code=${code}, signal=${signal}). Auto-restarting on port ${port} (attempt ${serverCrashRetries}/5)...`
          );
          autoRestartTimer = setTimeout(() => {
            autoRestartTimer = null;
            if (!isAppQuitting && !serverProcess && !serverStartPromise) {
              start().catch((err) => {
                activeServerPort = null;
                console.error('[WordNest Server Auto-Restart Failed]', err);
              });
            }
          }, 600 * serverCrashRetries);
        }
      });

      serverProcess.stderr?.on('data', (chunk) => {
        const text = chunk.toString();
        stderrBuf = (stderrBuf + text).slice(-2000);
        console.error('[WordNest Server]', text);
      });

      let checkExit = null;
      const waitAbort = new AbortController();
      try {
        await Promise.race([
          waitForServer(url, 20000, waitAbort.signal),
          new Promise((_resolve, reject) => {
            checkExit = setInterval(() => {
              if (exitedEarly) {
                clearInterval(checkExit);
                checkExit = null;
                reject(
                  new Error(
                    `Embedded server exited early (code=${exitedEarly.code}, signal=${exitedEarly.signal}):\n${stderrBuf}`
                  )
                );
              }
            }, 100);
          }),
        ]);
      } catch (err) {
        activeServerPort = null;
        if (serverProcess) {
          const procToStop = serverProcess;
          serverProcess = null;
          await terminateChildProcess(procToStop, 1000);
        }
        throw err;
      } finally {
        waitAbort.abort();
        if (checkExit) {
          clearInterval(checkExit);
          checkExit = null;
        }
      }

      activeServerUrl = url;
      if (serverStabilityTimer) clearTimeout(serverStabilityTimer);
      serverStabilityTimer = setTimeout(() => {
        serverStabilityTimer = null;
        serverCrashRetries = 0;
      }, 30_000);
      return url;
    })();

    try {
      return await serverStartPromise;
    } finally {
      serverStartPromise = null;
    }
  }

  async function stop() {
    isAppQuitting = true;
    activeServerUrl = null;
    if (serverStabilityTimer) {
      clearTimeout(serverStabilityTimer);
      serverStabilityTimer = null;
    }
    if (autoRestartTimer) {
      clearTimeout(autoRestartTimer);
      autoRestartTimer = null;
    }
    const proc = serverProcess;
    serverProcess = null;
    if (proc) {
      await terminateChildProcess(proc, stopTimeoutMs);
    }
  }

  return {
    start,
    stop,
    getSafeDevUrl,
    getAllowedAppOrigin,
    isTrustedIpcSender,
    getActiveServerUrl: () => activeServerUrl,
    getActiveServerPort: () => activeServerPort,
  };
}

module.exports = {
  DEFAULT_CLOUD_GATEWAY_URL,
  createEmbeddedServerManager,
  findFreePort,
  parseRuntimeEnvFile,
  resolveBootstrapScriptPath,
  waitForServer,
};
