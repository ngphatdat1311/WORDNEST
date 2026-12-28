import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  auditPackagedResources,
  assertPackagedResourcesClean,
  stripPaidAssetsFromStandalone,
  stripRuntimeDataFromStandalone,
  FORBIDDEN_RUNTIME_DATA_FILES,
  FREE_SAMPLE_EXPLANATION_FILES,
  MIN_SECRET_VALUE_LENGTH,
} = require('../scripts/verify-packaging-security.cjs');

/**
 * Builds a Chromium ASAR binary archive from a raw header tree + raw payload chunks.
 * Supports normal files, symlink entries (`{ link: '...' }`), and crafted invalid/traversal headers for adversarial tests.
 */
function writeRawTestAsar(
  destPath: string,
  headerTree: { files: Record<string, unknown> },
  payloadBuf: Buffer,
  opts?: { truncatePayloadTo?: number }
): void {
  const jsonBuf = Buffer.from(JSON.stringify(headerTree), 'utf8');
  const paddedJsonLen = Math.ceil(jsonBuf.length / 4) * 4;
  const paddedJsonBuf = Buffer.alloc(paddedJsonLen);
  jsonBuf.copy(paddedJsonBuf);

  const preamble = Buffer.alloc(16);
  preamble.writeUInt32LE(4, 0);
  preamble.writeUInt32LE(8 + paddedJsonLen, 4);
  preamble.writeUInt32LE(4 + paddedJsonLen, 8);
  preamble.writeUInt32LE(jsonBuf.length, 12);

  const finalPayload =
    opts?.truncatePayloadTo !== undefined
      ? payloadBuf.subarray(0, opts.truncatePayloadTo)
      : payloadBuf;

  fs.writeFileSync(destPath, Buffer.concat([preamble, paddedJsonBuf, finalPayload]));
}

function writeTestAsar(destPath: string, filesMap: Record<string, string>): void {
  const tree: { files: Record<string, unknown> } = { files: {} };
  const chunks: Buffer[] = [];
  let offset = 0;

  for (const [relPath, content] of Object.entries(filesMap)) {
    const buf = Buffer.from(content, 'utf8');
    const parts = relPath.split('/').filter(Boolean);
    let cursor = tree.files as Record<string, unknown>;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      if (!cursor[seg]) cursor[seg] = { files: {} };
      cursor = (cursor[seg] as { files: Record<string, unknown> }).files;
    }
    const fileName = parts[parts.length - 1];
    cursor[fileName] = { size: buf.length, offset: String(offset) };
    chunks.push(buf);
    offset += buf.length;
  }

  writeRawTestAsar(destPath, tree, Buffer.concat(chunks));
}

function createMinimalValidPng(): Buffer {
  // Real PNG signature (89 50 4E 47 0D 0A 1A 0A) + IHDR chunk with binary NUL bytes
  return Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  ]);
}

function createCleanMockResources(): { tmpRoot: string; resourcesDir: string; standaloneDir: string } {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-pkg-sec-'));
  const resourcesDir = path.join(tmpRoot, 'resources');
  const standaloneDir = path.join(resourcesDir, 'standalone');
  fs.mkdirSync(path.join(standaloneDir, '.next', 'static', 'chunks'), { recursive: true });
  fs.mkdirSync(path.join(standaloneDir, '.next', 'server', 'chunks'), { recursive: true });
  fs.mkdirSync(path.join(standaloneDir, '.next', 'server', 'app', 'api', 'admin', 'users', '[id]', 'data'), {
    recursive: true,
  });
  fs.mkdirSync(path.join(standaloneDir, 'node_modules', 'ws'), { recursive: true });
  fs.mkdirSync(path.join(standaloneDir, '.next', 'node_modules'), { recursive: true });
  fs.mkdirSync(path.join(standaloneDir, 'public'), { recursive: true });
  fs.mkdirSync(path.join(resourcesDir, 'app.asar.unpacked'), { recursive: true });

  fs.writeFileSync(path.join(standaloneDir, 'server.js'), 'console.log("wordnest ready");\n');
  fs.writeFileSync(
    path.join(standaloneDir, '.next', 'static', 'chunks', 'app.js'),
    'export const APP_NAME = "WordNest";\n'
  );
  // Legitimate server-side process.env read (must NOT false-positive)
  fs.writeFileSync(
    path.join(standaloneDir, '.next', 'server', 'chunks', 'payos.js'),
    'export function getKey(){ return process.env.PAYOS_API_KEY || ""; }\n'
  );
  // Legitimate Next.js API route directory named `data` inside `.next/server/app/` (must NOT false-positive)
  fs.writeFileSync(
    path.join(standaloneDir, '.next', 'server', 'app', 'api', 'admin', 'users', '[id]', 'data', 'route.js'),
    'export const runtime = "nodejs";\n'
  );
  // Legitimate code file containing `.env.js` (must NOT false-positive)
  fs.writeFileSync(
    path.join(standaloneDir, '.next', 'server', 'chunks', 'browser.env.js'),
    'export const isBrowser = false;\n'
  );
  // Legitimate valid binary PNG image (must NOT false-positive)
  fs.writeFileSync(path.join(standaloneDir, 'public', 'logo.png'), createMinimalValidPng());
  // Legitimate internal Turbopack-style symlink inside resourcesDir (must NOT false-positive)
  fs.writeFileSync(path.join(standaloneDir, 'node_modules', 'ws', 'index.js'), 'module.exports = {};\n');
  fs.symlinkSync(
    '../../node_modules/ws',
    path.join(standaloneDir, '.next', 'node_modules', 'ws-turbopack-link')
  );

  fs.writeFileSync(
    path.join(resourcesDir, 'antigravity-tutor-bridge.py'),
    'print("bridge ok")\n'
  );
  writeTestAsar(path.join(resourcesDir, 'app.asar'), {
    'electron/main.js': 'const CLOUD = "https://wordnest-d1-api.wordnest-phatdat.workers.dev";\n',
    'package.json': '{"name":"wordnest","version":"3.2.0"}\n',
  });

  return { tmpRoot, resourcesDir, standaloneDir };
}

test('packaging security gate passes cleanly on valid resources, valid PNG, safe internal Turbopack symlink, and app.asar', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  try {
    const res = assertPackagedResourcesClean({ resourcesDir, standaloneDir });
    assert.equal(res.ok, true);
    assert.equal(res.violations.length, 0);
    assert.ok(res.scannedFiles >= 7);
    assert.equal(res.scannedAsarEntries, 2);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('packaging security gate FAILS when standalone/data or any of the 5 runtime files exist', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  try {
    const dataDir = path.join(standaloneDir, 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    for (const fileName of [
      'wordnest-ai-keys.json',
      'wordnest-auth-db.json',
      'wordnest-commercial-db.json',
      'wordnest-telemetry.json',
      'question-reports.jsonl',
    ]) {
      assert.equal(FORBIDDEN_RUNTIME_DATA_FILES.has(fileName), true);
      fs.writeFileSync(path.join(dataDir, fileName), '{}');
    }

    const res = auditPackagedResources({ resourcesDir, standaloneDir });
    assert.equal(res.ok, false);
    assert.ok(res.violations.some((v: { rule: string }) => v.rule === 'FORBIDDEN_STANDALONE_RUNTIME_DIR'));
    const dataFileHits = res.violations.filter(
      (v: { rule: string }) => v.rule === 'FORBIDDEN_RUNTIME_DATA_FILE'
    );
    assert.equal(dataFileHits.length, 5);
    assert.throws(() => assertPackagedResourcesClean({ resourcesDir, standaloneDir }), /HARD GATE FAILED/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('AUD-HIGH-1: symlink to file containing secret, symlink to directory containing secret, symlink escape & symlink loop ALL FAIL', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  const fakeKeyA = 'AIzaSySymlinkFileSecret0123456789abcdef';
  const fakeKeyB = 'AIzaSySymlinkDirSecret0123456789abcdefg';
  try {
    // 1. Internal symlink to a file containing a secret (even if hidden inside resources)
    const internalVault = path.join(resourcesDir, 'internal-hidden');
    fs.mkdirSync(internalVault, { recursive: true });
    fs.writeFileSync(path.join(internalVault, 'payload.txt'), `key=${fakeKeyA}\n`);
    fs.symlinkSync(
      path.join(internalVault, 'payload.txt'),
      path.join(standaloneDir, 'public', 'link-to-secret-file.txt')
    );

    // 2. Internal symlink to a directory containing a secret
    const internalSubDir = path.join(resourcesDir, 'internal-dir-target');
    fs.mkdirSync(internalSubDir, { recursive: true });
    fs.writeFileSync(path.join(internalSubDir, 'nested.json'), JSON.stringify({ k: fakeKeyB }));
    fs.symlinkSync(internalSubDir, path.join(standaloneDir, 'public', 'link-to-secret-dir'));

    // 3. Symlink escaping outside resourcesDir
    const outsideDir = path.join(tmpRoot, 'outside-repo');
    fs.mkdirSync(outsideDir, { recursive: true });
    fs.writeFileSync(path.join(outsideDir, 'outside.txt'), 'safe content outside root');
    fs.symlinkSync(outsideDir, path.join(standaloneDir, 'public', 'escape-dir'));

    // 4. Symlink loop (ancestor cycle inside resourcesDir)
    const loopParent = path.join(standaloneDir, 'public', 'loop-root');
    fs.mkdirSync(path.join(loopParent, 'child'), { recursive: true });
    fs.symlinkSync(loopParent, path.join(loopParent, 'child', 'back-to-root'));

    // 5. Dangling / broken symlink
    fs.symlinkSync(path.join(resourcesDir, 'does-not-exist.json'), path.join(standaloneDir, 'public', 'broken-link'));

    let thrownMessage = '';
    try {
      assertPackagedResourcesClean({ resourcesDir, standaloneDir });
    } catch (err) {
      thrownMessage = err instanceof Error ? err.message : String(err);
    }

    assert.match(thrownMessage, /HARD GATE FAILED/);
    assert.match(thrownMessage, /GEMINI_API_KEY_PATTERN/);
    assert.match(thrownMessage, /SYMLINK_ESCAPES_PACKAGE_ROOT/);
    assert.match(thrownMessage, /SYMLINK_CYCLE_DETECTED/);
    assert.match(thrownMessage, /SYMLINK_BROKEN_OR_LOOP/);
    assert.equal(thrownMessage.includes(fakeKeyA), false, 'Must NOT print symlinked file secret');
    assert.equal(thrownMessage.includes(fakeKeyB), false, 'Must NOT print symlinked dir secret');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('AUD-V2-MED-1: directory previously visited in reduced dep mode (node_modules) MUST still be full-scanned when symlinked from public/', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  const fakeKey = 'AIzaSyBypassNodeModulesSymlink0123456789';
  try {
    // 1. Place secret inside node_modules/hidden-pkg (visited first in reduced `dep` mode)
    const hiddenPkgDir = path.join(standaloneDir, 'node_modules', 'hidden-pkg');
    fs.mkdirSync(hiddenPkgDir, { recursive: true });
    fs.writeFileSync(
      path.join(hiddenPkgDir, 'leaked.json'),
      JSON.stringify({ apiKey: fakeKey })
    );

    // 2. Expose that directory via a symlink in full-scan path `standalone/public/exposed-link`
    fs.symlinkSync(hiddenPkgDir, path.join(standaloneDir, 'public', 'exposed-link'));

    const res = auditPackagedResources({ resourcesDir, standaloneDir });
    assert.equal(res.ok, false, 'Scanner MUST fail when node_modules dir with secret is symlinked into public/');
    assert.ok(
      res.violations.some(
        (v: { rule: string; path: string }) =>
          v.rule === 'GEMINI_API_KEY_PATTERN' && v.path.includes('public/exposed-link/leaked.json')
      ),
      'Must catch GEMINI_API_KEY_PATTERN via full-scan symlink path'
    );

    let thrownMessage = '';
    try {
      assertPackagedResourcesClean({ resourcesDir, standaloneDir });
    } catch (err) {
      thrownMessage = err instanceof Error ? err.message : String(err);
    }
    assert.match(thrownMessage, /HARD GATE FAILED/);
    assert.match(thrownMessage, /GEMINI_API_KEY_PATTERN/);
    assert.equal(thrownMessage.includes(fakeKey), false, 'Must NOT print secret value in error log');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('AUD-V3-MED-1 & AUD-V3-LOW-1: nested public/node_modules/, public/.next/data/, app.asar electron/node_modules/, and app.asar.unpacked/node_modules/ ALL FAIL in full mode', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  const fakePubNmKey = 'AIzaSyNestedPublicNodeModules0123456789';
  const fakeAsarNmKey = 'AIzaSyNestedAsarNodeModules0123456789ab';
  const fakeUnpackedNmKey = 'AIzaSyUnpackedNodeModules0123456789abcd';

  try {
    // 1. Nested node_modules inside public/ containing Gemini key
    const pubNmDir = path.join(standaloneDir, 'public', 'node_modules', 'evil-pkg');
    fs.mkdirSync(pubNmDir, { recursive: true });
    fs.writeFileSync(path.join(pubNmDir, 'leaked.json'), JSON.stringify({ apiKey: fakePubNmKey }));

    // 2. Nested .next/data inside public/ containing wordnest-ai-keys.json
    const pubNextDataDir = path.join(standaloneDir, 'public', '.next', 'data');
    fs.mkdirSync(pubNextDataDir, { recursive: true });
    fs.writeFileSync(path.join(pubNextDataDir, 'wordnest-ai-keys.json'), '[]');

    // 3. Nested electron/node_modules inside app.asar containing Gemini key
    writeTestAsar(path.join(resourcesDir, 'app.asar'), {
      'electron/main.js': 'console.log("ok");\n',
      'electron/node_modules/evil.js': `export const k = "${fakeAsarNmKey}";\n`,
    });

    // 4. Nested node_modules inside app.asar.unpacked containing Gemini key + PayOS identifier
    const unpackedNmDir = path.join(resourcesDir, 'app.asar.unpacked', 'node_modules', 'evil');
    fs.mkdirSync(unpackedNmDir, { recursive: true });
    fs.writeFileSync(
      path.join(unpackedNmDir, 'leak.js'),
      `export const k = "${fakeUnpackedNmKey}"; export const p = "PAYOS_API_KEY";\n`
    );

    const res = auditPackagedResources({ resourcesDir, standaloneDir });
    assert.equal(res.ok, false);

    assert.ok(
      res.violations.some(
        (v: { rule: string; path: string }) =>
          v.rule === 'GEMINI_API_KEY_PATTERN' && v.path.includes('public/node_modules/evil-pkg/leaked.json')
      ),
      'Must catch secret inside standalone/public/node_modules/'
    );
    assert.ok(
      res.violations.some(
        (v: { rule: string; path: string }) =>
          v.rule === 'FORBIDDEN_STANDALONE_RUNTIME_DIR' && v.path.includes('public/.next/data')
      ),
      'Must reject standalone/public/.next/data as forbidden nested runtime directory'
    );
    assert.ok(
      res.violations.some(
        (v: { rule: string; path: string }) =>
          v.rule === 'FORBIDDEN_RUNTIME_DATA_FILE' && v.path.includes('public/.next/data/wordnest-ai-keys.json')
      ),
      'Must reject wordnest-ai-keys.json inside standalone/public/.next/data'
    );
    assert.ok(
      res.violations.some(
        (v: { rule: string; path: string }) =>
          v.rule === 'GEMINI_API_KEY_PATTERN' && v.path === 'app.asar/electron/node_modules/evil.js'
      ),
      'Must full-scan nested electron/node_modules inside app.asar'
    );
    assert.ok(
      res.violations.some(
        (v: { rule: string; path: string }) =>
          v.rule === 'GEMINI_API_KEY_PATTERN' && v.path.includes('app.asar.unpacked/node_modules/evil/leak.js')
      ),
      'Must full-scan app.asar.unpacked/node_modules/'
    );

    let thrownMessage = '';
    try {
      assertPackagedResourcesClean({ resourcesDir, standaloneDir });
    } catch (err) {
      thrownMessage = err instanceof Error ? err.message : String(err);
    }
    assert.match(thrownMessage, /HARD GATE FAILED/);
    assert.equal(thrownMessage.includes(fakePubNmKey), false, 'Must NOT print secret value');
    assert.equal(thrownMessage.includes(fakeAsarNmKey), false, 'Must NOT print secret value');
    assert.equal(thrownMessage.includes(fakeUnpackedNmKey), false, 'Must NOT print secret value');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('AUD-MED-1: unreadable file (chmod 0000) causes FAIL-CLOSED violation instead of ok:true', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  const unreadablePath = path.join(standaloneDir, 'public', 'locked-secret.json');
  try {
    fs.writeFileSync(unreadablePath, '{"key":"AIzaSyLockedSecretValue0123456789abcdef"}');
    fs.chmodSync(unreadablePath, 0o000);

    const res = auditPackagedResources({ resourcesDir, standaloneDir });
    assert.equal(res.ok, false);
    assert.ok(
      res.violations.some(
        (v: { rule: string; path: string }) =>
          v.rule === 'UNREADABLE_PACKAGED_ARTIFACT' && v.path.includes('locked-secret.json')
      )
    );
  } finally {
    try {
      fs.chmodSync(unreadablePath, 0o600);
    } catch {
      // ignore cleanup chmod error
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('AUD-MED-2: disguised .png/.pdf/.zip text files containing secrets FAIL, and live secret inside real binary PNG ALSO FAILS', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  const fakePngKey = 'AIzaSyFakePngTextSecret0123456789abcdef';
  const fakePdfSecret = 'google_oauth_secret_998877665544';
  const fakeZipBearer = 'wn_sess_disguised_zip_token_0123456789';
  const liveBinarySecret = 'live_secret_embedded_in_real_png_9988';

  try {
    // Disguised .png containing plain UTF-8 text secret
    fs.writeFileSync(path.join(standaloneDir, 'public', 'disguised.png'), `GEMINI_API_KEY=${fakePngKey}\n`);
    // Disguised .pdf starting with %PDF-1.4 but pure UTF-8 text (no binary NUL bytes)
    fs.writeFileSync(
      path.join(standaloneDir, 'public', 'disguised.pdf'),
      `%PDF-1.4\nGOOGLE_CLIENT_SECRET="${fakePdfSecret}"\n`
    );
    // Disguised .zip containing Bearer token
    fs.writeFileSync(
      path.join(standaloneDir, 'public', 'disguised.zip'),
      `Authorization: "Bearer ${fakeZipBearer}"\n`
    );
    // Real valid binary PNG with embedded build-host live secret bytes
    const pngWithSecret = Buffer.concat([createMinimalValidPng(), Buffer.from(liveBinarySecret, 'utf8')]);
    fs.writeFileSync(path.join(standaloneDir, 'public', 'real-binary-with-leak.png'), pngWithSecret);

    let thrownMessage = '';
    try {
      assertPackagedResourcesClean({
        resourcesDir,
        standaloneDir,
        extraLiveSecrets: [{ keyName: 'env:WORDNEST_D1_API_SECRET', value: liveBinarySecret }],
      });
    } catch (err) {
      thrownMessage = err instanceof Error ? err.message : String(err);
    }

    assert.match(thrownMessage, /HARD GATE FAILED/);
    assert.match(thrownMessage, /disguised\.png/);
    assert.match(thrownMessage, /disguised\.pdf/);
    assert.match(thrownMessage, /disguised\.zip/);
    assert.match(thrownMessage, /real-binary-with-leak\.png/);
    assert.match(thrownMessage, /LIVE_SECRET_VALUE_LEAK/);

    assert.equal(thrownMessage.includes(fakePngKey), false);
    assert.equal(thrownMessage.includes(fakePdfSecret), false);
    assert.equal(thrownMessage.includes(fakeZipBearer), false);
    assert.equal(thrownMessage.includes(liveBinarySecret), false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('AUD-MED-3: .env variants (.env_local, prod.env), runtime DB backups (.bak/.tmp/.lock), and nested data/ dirs ALL FAIL', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  try {
    fs.writeFileSync(path.join(standaloneDir, '.env_local'), 'FOO=1\n');
    fs.writeFileSync(path.join(standaloneDir, 'prod.env'), 'BAR=2\n');
    fs.writeFileSync(path.join(resourcesDir, '.env.production'), 'BAZ=3\n');
    fs.writeFileSync(path.join(standaloneDir, 'wordnest-auth-db.json.bak'), '{}');
    fs.writeFileSync(path.join(standaloneDir, 'wordnest-auth-db.json.tmp'), '{}');
    fs.writeFileSync(path.join(standaloneDir, 'wordnest-auth-db.json.lock'), '');
    const nestedDataDir = path.join(standaloneDir, 'public', 'nested', 'data');
    fs.mkdirSync(nestedDataDir, { recursive: true });
    fs.writeFileSync(path.join(nestedDataDir, 'notes.txt'), 'nested runtime data');

    const res = auditPackagedResources({ resourcesDir, standaloneDir });
    assert.equal(res.ok, false);

    const envPaths = res.violations
      .filter((v: { rule: string }) => v.rule === 'FORBIDDEN_ENV_FILE')
      .map((v: { path: string }) => v.path);
    assert.ok(envPaths.some((p: string) => p.endsWith('.env_local')));
    assert.ok(envPaths.some((p: string) => p.endsWith('prod.env')));
    assert.ok(envPaths.some((p: string) => p.endsWith('.env.production')));

    const dbBackupPaths = res.violations
      .filter((v: { rule: string }) => v.rule === 'FORBIDDEN_RUNTIME_DATA_FILE')
      .map((v: { path: string }) => v.path);
    assert.ok(dbBackupPaths.some((p: string) => p.endsWith('wordnest-auth-db.json.bak')));
    assert.ok(dbBackupPaths.some((p: string) => p.endsWith('wordnest-auth-db.json.tmp')));
    assert.ok(dbBackupPaths.some((p: string) => p.endsWith('wordnest-auth-db.json.lock')));

    assert.ok(
      res.violations.some(
        (v: { rule: string; path: string }) =>
          v.rule === 'FORBIDDEN_STANDALONE_RUNTIME_DIR' && v.path.includes('public/nested/data')
      )
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('AUD-LOW-1 & AUD-LOW-2: app.asar.unpacked PayOS exposure & ASAR symlink / path traversal / invalid offset / truncated archive ALL FAIL', () => {
  // Part 1: app.asar.unpacked containing PayOS identifier (even without literal assignment)
  {
    const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
    try {
      fs.writeFileSync(
        path.join(resourcesDir, 'app.asar.unpacked', 'helper.js'),
        'export const keyName = "PAYOS_CLIENT_ID";\n'
      );
      const res = auditPackagedResources({ resourcesDir, standaloneDir });
      assert.equal(res.ok, false);
      assert.ok(
        res.violations.some(
          (v: { rule: string; path: string }) =>
            v.rule === 'PAYOS_SECRET_IDENTIFIER_EXPOSURE' && v.path.startsWith('app.asar.unpacked/')
        )
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }

  // Part 2: ASAR symlink escape, path traversal segment `..`, and out-of-bounds offset
  {
    const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
    try {
      const payload = Buffer.from('hello', 'utf8');
      writeRawTestAsar(
        path.join(resourcesDir, 'app.asar'),
        {
          files: {
            '..': { files: { 'escape.txt': { size: 5, offset: '0' } } },
            'evil-link': { link: '../../outside.env' },
            'oob.js': { size: 99999, offset: '0' },
          },
        },
        payload
      );
      const res = auditPackagedResources({ resourcesDir, standaloneDir });
      assert.equal(res.ok, false);
      const rules = new Set(res.violations.map((v: { rule: string }) => v.rule));
      assert.equal(rules.has('ASAR_PATH_TRAVERSAL'), true);
      assert.equal(rules.has('ASAR_UNSAFE_SYMLINK'), true);
      assert.equal(rules.has('ASAR_INVALID_ENTRY_BOUNDS'), true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }

  // Part 3: Truncated ASAR archive (header length exceeds actual file size)
  {
    const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
    try {
      writeRawTestAsar(
        path.join(resourcesDir, 'app.asar'),
        { files: { 'a.js': { size: 100, offset: '0' } } },
        Buffer.alloc(100, 0x41),
        { truncatePayloadTo: 10 }
      );
      const res = auditPackagedResources({ resourcesDir, standaloneDir });
      assert.equal(res.ok, false);
      assert.ok(
        res.violations.some((v: { rule: string }) => v.rule === 'ASAR_INVALID_ENTRY_BOUNDS')
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }
});

test('AUD-LOW-3: 12-char secret boundary consistent across regex & collector, and ZERO secret values ever printed in logs', () => {
  assert.equal(MIN_SECRET_VALUE_LENGTH, 12);
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  const secret12Char = 'AbCdEf123456'; // exact 12-char boundary
  const fakeGeminiKey = 'AIzaSyTestFakeKey0123456789abcdefghijklm';
  const fakeD1Secret = 'd1_live_worker_secret_value_1122334455';
  const fakeBearer = 'wn_sess_live_token_abcdef0123456789';

  try {
    fs.writeFileSync(
      path.join(standaloneDir, 'public', 'short-secret.json'),
      JSON.stringify({ WORKER_SECRET: secret12Char, key: fakeGeminiKey })
    );
    writeTestAsar(path.join(resourcesDir, 'app.asar'), {
      'electron/leaked.js': `const h = { Authorization: "Bearer ${fakeBearer}" }; const p = "PAYOS_CHECKSUM_KEY";\n`,
    });
    fs.writeFileSync(
      path.join(standaloneDir, 'server.js'),
      `console.log("${fakeD1Secret}");\n`
    );

    let thrownMessage = '';
    try {
      assertPackagedResourcesClean({
        resourcesDir,
        standaloneDir,
        extraLiveSecrets: [{ keyName: 'env:WORDNEST_D1_API_SECRET', value: fakeD1Secret }],
      });
    } catch (err) {
      thrownMessage = err instanceof Error ? err.message : String(err);
    }

    assert.match(thrownMessage, /HARD GATE FAILED/);
    assert.match(thrownMessage, /HARDCODED_SECRET_ASSIGNMENT/);
    assert.match(thrownMessage, /GEMINI_API_KEY_PATTERN/);
    assert.match(thrownMessage, /BEARER_TOKEN_LITERAL/);
    assert.match(thrownMessage, /PAYOS_SECRET_IDENTIFIER_EXPOSURE/);
    assert.match(thrownMessage, /LIVE_SECRET_VALUE_LEAK/);

    assert.equal(thrownMessage.includes(secret12Char), false, 'Must NOT leak 12-char secret in log');
    assert.equal(thrownMessage.includes(fakeGeminiKey), false, 'Must NOT leak Gemini key in log');
    assert.equal(thrownMessage.includes(fakeD1Secret), false, 'Must NOT leak D1 secret in log');
    assert.equal(thrownMessage.includes(fakeBearer), false, 'Must NOT leak Bearer token in log');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('stripRuntimeDataFromStandalone removes standalone/data, nested data/, and .env* without touching sibling repo data/', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-strip-test-'));
  try {
    const repoDataDir = path.join(tmpRoot, 'data');
    const standaloneDir = path.join(tmpRoot, '.next', 'standalone');
    fs.mkdirSync(repoDataDir, { recursive: true });
    fs.mkdirSync(path.join(standaloneDir, 'data'), { recursive: true });
    fs.mkdirSync(path.join(standaloneDir, 'sub', 'data'), { recursive: true });
    fs.writeFileSync(path.join(repoDataDir, 'wordnest-ai-keys.json'), '[{"id":"keep-repo"}]');
    fs.writeFileSync(path.join(standaloneDir, 'data', 'wordnest-ai-keys.json'), '[{"id":"strip-me"}]');
    fs.writeFileSync(path.join(standaloneDir, 'sub', 'data', 'nested.json'), '{}');
    fs.writeFileSync(path.join(standaloneDir, '.env_local'), 'SECRET=123');
    fs.writeFileSync(path.join(standaloneDir, 'wordnest-auth-db.json.bak'), '{}');

    const { removedPaths } = stripRuntimeDataFromStandalone(standaloneDir);
    assert.ok(removedPaths.includes('data'));
    assert.ok(removedPaths.includes('sub/data'));
    assert.ok(removedPaths.includes('.env_local'));
    assert.ok(removedPaths.includes('wordnest-auth-db.json.bak'));

    assert.equal(fs.existsSync(path.join(standaloneDir, 'data')), false);
    assert.equal(fs.existsSync(path.join(standaloneDir, 'sub', 'data')), false);
    assert.equal(fs.existsSync(path.join(standaloneDir, '.env_local')), false);
    assert.equal(fs.existsSync(path.join(standaloneDir, 'wordnest-auth-db.json.bak')), false);
    assert.equal(
      fs.readFileSync(path.join(repoDataDir, 'wordnest-ai-keys.json'), 'utf8'),
      '[{"id":"keep-repo"}]'
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});


// ═══════════════════════════════════════════════════════════════════════════════
// W2A-S3 / OWNER RULING C-3: PAID ASSET, PAID EXPLANATION & NFT PACKAGING GATES
// ═══════════════════════════════════════════════════════════════════════════════

test('C-3 (W2A-S3): stripPaidAssetsFromStandalone retains ONLY the 2 free TOEIC sample explanations and 0 paid assets', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  try {
    const explDir = path.join(standaloneDir, 'src', 'server-data', 'exam-explanations');
    fs.mkdirSync(explDir, { recursive: true });
    for (const f of FREE_SAMPLE_EXPLANATION_FILES) {
      fs.writeFileSync(path.join(explDir, f), '{"examId":"free","questions":{}}');
    }
    fs.writeFileSync(path.join(explDir, 'toeic-ai-600-t1-rc.json'), '{"examId":"paid"}');
    const assetsDir = path.join(standaloneDir, 'src', 'server-data', 'exam-assets', 'exams-latex');
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.writeFileSync(path.join(assetsDir, 'toeic-ai-600-t1-lc.tex'), 'paid tex');
    fs.mkdirSync(path.join(standaloneDir, 'public', 'audio'), { recursive: true });
    fs.writeFileSync(path.join(standaloneDir, 'public', 'audio', 'mini-lc-01.mp3'), 'fake mp3');

    const stripped = stripPaidAssetsFromStandalone(standaloneDir);
    assert.ok(stripped.removedPaths.length >= 3);
    assert.deepEqual(fs.readdirSync(explDir).sort(), [...FREE_SAMPLE_EXPLANATION_FILES].sort());
    assert.equal(fs.existsSync(path.join(standaloneDir, 'src', 'server-data', 'exam-assets')), false);

    const res = assertPackagedResourcesClean({
      resourcesDir,
      standaloneDir,
      requireFreeSampleExplanations: true,
    });
    assert.equal(res.ok, true);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('C-3 (W2A-S3): NFT-injected paid explanation, paid exam asset, mini-lc clip, NFT manifest reference, and missing free sample ALL FAIL', () => {
  const { tmpRoot, resourcesDir, standaloneDir } = createCleanMockResources();
  try {
    // 1. Seed paid explanation JSON + omit one free sample
    const explDir = path.join(standaloneDir, 'src', 'server-data', 'exam-explanations');
    fs.mkdirSync(explDir, { recursive: true });
    fs.writeFileSync(path.join(explDir, 'toeic-ai-450-t1-lc.json'), '{}');
    fs.writeFileSync(path.join(explDir, 'toeic-ai-600-t1-rc.json'), '{}');

    // 2. Seed paid exam-assets directory + public paid audio + mini-lc
    const paidAssetsDir = path.join(standaloneDir, 'src', 'server-data', 'exam-assets', 'exams-latex');
    fs.mkdirSync(paidAssetsDir, { recursive: true });
    fs.writeFileSync(path.join(paidAssetsDir, 'toeic-ai-600-t1-lc.tex'), 'paid');
    fs.mkdirSync(path.join(standaloneDir, 'public', 'exam-audio'), { recursive: true });
    fs.writeFileSync(path.join(standaloneDir, 'public', 'exam-audio', 'toeic-ai-600-t1-lc.mp3'), 'paid');
    fs.mkdirSync(path.join(standaloneDir, 'public', 'audio'), { recursive: true });
    fs.writeFileSync(path.join(standaloneDir, 'public', 'audio', 'mini-lc-01.mp3'), 'paid');

    // 3. Synthetic .nft.json referencing paid explanation
    const nftPath = path.join(standaloneDir, '.next', 'server', 'route.js.nft.json');
    fs.writeFileSync(
      nftPath,
      JSON.stringify({
        files: ['../../../src/server-data/exam-explanations/toeic-ai-600-t1-rc.json'],
      })
    );

    const res = auditPackagedResources({
      resourcesDir,
      standaloneDir,
      requireFreeSampleExplanations: true,
    });
    assert.equal(res.ok, false);
    const rules = new Set(res.violations.map((v: { rule: string }) => v.rule));
    assert.equal(rules.has('FORBIDDEN_PAID_EXAM_ASSETS_DIR'), true);
    assert.equal(rules.has('FORBIDDEN_PAID_EXPLANATION_JSON'), true);
    assert.equal(rules.has('MISSING_FREE_SAMPLE_EXPLANATION'), true);
    assert.equal(rules.has('FORBIDDEN_PAID_EXAM_ASSET'), true);
    assert.equal(rules.has('FORBIDDEN_NFT_PAID_ASSET_REFERENCE'), true);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('C-3 (W2A-S3): after-pack.cjs replaces destination exam-explanations with ONLY the 2 free TOEIC 450 T1 JSONs and fails closed if either source file is missing', async () => {
  const afterPackMod = require('../scripts/after-pack.cjs') as {
    default: (ctx: unknown) => Promise<void>;
  };

  const makeAfterPackFixture = () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-afterpack-c3-'));
    fs.mkdirSync(path.join(tmpRoot, 'electron'), { recursive: true });
    fs.writeFileSync(path.join(tmpRoot, 'electron', 'standalone-bootstrap.cjs'), '// bootstrap fixture');
    const srcNodeModules = path.join(tmpRoot, '.next', 'standalone', 'node_modules', 'next');
    fs.mkdirSync(srcNodeModules, { recursive: true });
    fs.writeFileSync(path.join(srcNodeModules, 'package.json'), '{"name":"next"}');

    const srcExplDir = path.join(tmpRoot, 'src', 'server-data', 'exam-explanations');
    fs.mkdirSync(srcExplDir, { recursive: true });

    const appOutDir = path.join(tmpRoot, 'out');
    const resourcesDir = path.join(appOutDir, 'resources');
    const standaloneDir = path.join(resourcesDir, 'standalone');
    const pubDir = path.join(standaloneDir, 'public');

    fs.mkdirSync(path.join(standaloneDir, '.next', 'static'), { recursive: true });
    fs.writeFileSync(path.join(standaloneDir, '.next', 'required-server-files.json'), '{}');
    fs.mkdirSync(path.join(pubDir, 'lessons'), { recursive: true });
    fs.writeFileSync(path.join(pubDir, 'pdf.worker.min.mjs'), '// worker');
    fs.writeFileSync(path.join(resourcesDir, 'antigravity-tutor-bridge.py'), '# bridge');

    for (const d of ['exams-latex', 'exam-images', 'exam-covers', 'exams-transcripts']) {
      fs.mkdirSync(path.join(pubDir, d), { recursive: true });
    }
    fs.writeFileSync(path.join(pubDir, 'exams-latex', 'toeic-ai-450-t1-lc.tex'), 'free sample');
    fs.writeFileSync(path.join(pubDir, 'exam-covers', 'toeic-ai-450-t1.jpg'), 'free cover');
    fs.writeFileSync(path.join(pubDir, 'exams-transcripts', 'toeic-ai-450-t1-lc.json'), '{}');
    fs.writeFileSync(
      path.join(pubDir, 'exams-manifest.json'),
      JSON.stringify({ totalExams: 24 })
    );

    const context = {
      electronPlatformName: 'linux',
      arch: 'x64',
      appOutDir,
      packager: {
        projectDir: tmpRoot,
        appInfo: { productFilename: 'WordNest' },
      },
    };

    return {
      tmpRoot,
      srcExplDir,
      dstExplDir: path.join(standaloneDir, 'src', 'server-data', 'exam-explanations'),
      bootstrapPath: path.join(resourcesDir, 'standalone-bootstrap.cjs'),
      context,
    };
  };

  // 1. Source has 2 free + paid explanations, destination has stale paid file -> destination is replaced with exact 2 free files
  const okFixture = makeAfterPackFixture();
  try {
    const lcPayload = '{"examId":"toeic-ai-450-t1-lc","source":"fresh"}';
    const rcPayload = '{"examId":"toeic-ai-450-t1-rc","source":"fresh"}';
    fs.writeFileSync(path.join(okFixture.srcExplDir, 'toeic-ai-450-t1-lc.json'), lcPayload);
    fs.writeFileSync(path.join(okFixture.srcExplDir, 'toeic-ai-450-t1-rc.json'), rcPayload);
    fs.writeFileSync(path.join(okFixture.srcExplDir, 'toeic-ai-450-t2-lc.json'), '{"paid":true}');
    fs.writeFileSync(path.join(okFixture.srcExplDir, 'toeic-ai-600-t1-rc.json'), '{"paid":true}');
    fs.writeFileSync(path.join(okFixture.srcExplDir, 'toeic-ai-850-t3-rc.json'), '{"paid":true}');

    // Pre-populate destination with a stale paid file and stale free content
    fs.mkdirSync(okFixture.dstExplDir, { recursive: true });
    fs.writeFileSync(path.join(okFixture.dstExplDir, 'toeic-ai-750-t2-lc.json'), '{"stalePaid":true}');
    fs.writeFileSync(path.join(okFixture.dstExplDir, 'toeic-ai-450-t1-lc.json'), '{"stale":true}');

    await afterPackMod.default(okFixture.context);
    assert.equal(fs.readFileSync(okFixture.bootstrapPath, 'utf8'), '// bootstrap fixture');

    assert.deepEqual(
      fs.readdirSync(okFixture.dstExplDir).sort(),
      ['toeic-ai-450-t1-lc.json', 'toeic-ai-450-t1-rc.json']
    );
    assert.equal(
      fs.readFileSync(path.join(okFixture.dstExplDir, 'toeic-ai-450-t1-lc.json'), 'utf8'),
      lcPayload
    );
    assert.equal(
      fs.readFileSync(path.join(okFixture.dstExplDir, 'toeic-ai-450-t1-rc.json'), 'utf8'),
      rcPayload
    );
  } finally {
    fs.rmSync(okFixture.tmpRoot, { recursive: true, force: true });
  }

  // 2. Fail closed when toeic-ai-450-t1-lc.json is missing from source
  const missingLcFixture = makeAfterPackFixture();
  try {
    fs.writeFileSync(path.join(missingLcFixture.srcExplDir, 'toeic-ai-450-t1-rc.json'), '{}');
    await assert.rejects(
      () => afterPackMod.default(missingLcFixture.context),
      /Missing required free sample explanation JSON:.*toeic-ai-450-t1-lc\.json/
    );
  } finally {
    fs.rmSync(missingLcFixture.tmpRoot, { recursive: true, force: true });
  }

  // 3. Fail closed when toeic-ai-450-t1-rc.json is missing from source
  const missingRcFixture = makeAfterPackFixture();
  try {
    fs.writeFileSync(path.join(missingRcFixture.srcExplDir, 'toeic-ai-450-t1-lc.json'), '{}');
    await assert.rejects(
      () => afterPackMod.default(missingRcFixture.context),
      /Missing required free sample explanation JSON:.*toeic-ai-450-t1-rc\.json/
    );
  } finally {
    fs.rmSync(missingRcFixture.tmpRoot, { recursive: true, force: true });
  }

  // 4. Fail closed when source exam-explanations directory itself is missing
  const missingDirFixture = makeAfterPackFixture();
  try {
    fs.rmSync(missingDirFixture.srcExplDir, { recursive: true, force: true });
    await assert.rejects(
      () => afterPackMod.default(missingDirFixture.context),
      /Missing required server explanations directory/
    );
  } finally {
    fs.rmSync(missingDirFixture.tmpRoot, { recursive: true, force: true });
  }
});
