import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const selfUpdater = require('../electron/self-updater.js');

describe('Universal 3-OS Zero-Cost In-App Self-Updater', () => {
  it('selects the optimal in-app update strategy for Windows, macOS, Linux AppImage & Linux .deb', () => {
    assert.equal(
      selfUpdater.detectInstallStrategy({ isPackaged: false, platform: 'win32', arch: 'x64' }),
      'external'
    );
    assert.equal(
      selfUpdater.detectInstallStrategy({ isPackaged: true, platform: 'win32', arch: 'x64' }),
      'electron-updater-silent'
    );
    assert.equal(
      selfUpdater.detectInstallStrategy({
        isPackaged: true,
        platform: 'linux',
        arch: 'x64',
        env: { APPIMAGE: '/home/user/WordNest.AppImage' },
      }),
      'electron-updater-silent'
    );
    assert.equal(
      selfUpdater.detectInstallStrategy({
        isPackaged: true,
        platform: 'linux',
        arch: 'x64',
        env: {},
      }),
      'linux-deb-pkexec'
    );
    assert.equal(
      selfUpdater.detectInstallStrategy({
        isPackaged: true,
        platform: 'linux',
        arch: 'arm64',
        env: {},
      }),
      'external'
    );
    assert.equal(
      selfUpdater.detectInstallStrategy({
        isPackaged: true,
        platform: 'darwin',
        arch: 'arm64',
        execPath: '/Applications/WordNest.app/Contents/MacOS/WordNest',
      }),
      'darwin-zip-swap'
    );
    // Mounted read-only DMG and macOS AppTranslocation should NOT attempt in-place swap
    assert.equal(
      selfUpdater.detectInstallStrategy({
        isPackaged: true,
        platform: 'darwin',
        arch: 'arm64',
        execPath: '/Volumes/WordNest 2.6.0/WordNest.app/Contents/MacOS/WordNest',
      }),
      'external'
    );
    assert.equal(
      selfUpdater.detectInstallStrategy({
        isPackaged: true,
        platform: 'darwin',
        arch: 'arm64',
        execPath: '/private/var/folders/xx/yy/T/AppTranslocation/ABC123/d/WordNest.app/Contents/MacOS/WordNest',
      }),
      'external'
    );
  });

  it('enforces strict HTTPS GitHub host allowlist for download & redirect URLs', () => {
    assert.equal(
      selfUpdater.isAllowedDownloadUrl(
        'https://github.com/ngphatdat1311/WORDNEST/releases/download/v2.6.0/wordnest_2.6.0_amd64.deb'
      ),
      true
    );
    assert.equal(
      selfUpdater.isAllowedDownloadUrl(
        'https://objects.githubusercontent.com/github-production-release-asset/12345'
      ),
      true
    );
    assert.equal(
      selfUpdater.isAllowedDownloadUrl('http://github.com/ngphatdat1311/WORDNEST/releases/latest'),
      false
    );
    assert.equal(
      selfUpdater.isAllowedDownloadUrl('https://evil-github.com/payload.deb'),
      false
    );
    assert.equal(selfUpdater.isAllowedDownloadUrl('https://127.0.0.1/payload.zip'), false);
  });

  it('picks the exact platform asset and preserves GitHub SHA-256 digest metadata', () => {
    const mockRelease = {
      assets: [
        {
          name: 'WordNest-2.6.0-universal-mac.zip',
          size: 224423697,
          browser_download_url:
            'https://github.com/ngphatdat1311/WORDNEST/releases/download/v2.6.0/WordNest-2.6.0-universal-mac.zip',
          digest:
            'sha256:251e765e1a44ce6ceb69393e5ef6a5e37a7703eaea8ca4cc4cff2a6eec0d8223',
        },
        {
          name: 'wordnest_2.6.0_amd64.deb',
          size: 106866732,
          browser_download_url:
            'https://github.com/ngphatdat1311/WORDNEST/releases/download/v2.6.0/wordnest_2.6.0_amd64.deb',
          digest:
            'sha256:898387af84b22e4db35e9e9d76b1c086b06f3fcbae7eb0109325ea890d6fe4c2',
        },
      ],
    };

    const deb = selfUpdater.pickSelfUpdateAsset(mockRelease, 'linux-deb-pkexec');
    assert.equal(deb?.name, 'wordnest_2.6.0_amd64.deb');
    assert.ok(deb?.digest.startsWith('sha256:'));

    const macZip = selfUpdater.pickSelfUpdateAsset(mockRelease, 'darwin-zip-swap');
    assert.equal(macZip?.name, 'WordNest-2.6.0-universal-mac.zip');
    assert.ok(macZip?.digest.startsWith('sha256:'));
  });

  it('verifies file SHA-256 and latest-mac.yml SHA-512 digests and rejects tampered files', async () => {
    const tmpFile = path.join(os.tmpdir(), `wn-digest-test-${Date.now()}.bin`);
    const payload = Buffer.from('wordnest-verified-release-binary-payload');
    fs.writeFileSync(tmpFile, payload);

    try {
      const expectedSha256 = crypto.createHash('sha256').update(payload).digest('hex');
      const expectedSha512B64 = crypto.createHash('sha512').update(payload).digest('base64');

      const sha256Spec = selfUpdater.parseExpectedDigest(`sha256:${expectedSha256}`);
      assert.ok(sha256Spec);
      assert.equal((await selfUpdater.verifyFileDigest(tmpFile, sha256Spec)).ok, true);

      const yml = `
version: 2.6.0
files:
  - url: WordNest-2.6.0-universal-mac.zip
    sha512: ${expectedSha512B64}
    size: ${payload.length}
`;
      const ymlSpec = selfUpdater.parseLatestYmlSha512(yml, 'WordNest-2.6.0-universal-mac.zip');
      assert.ok(ymlSpec);
      assert.equal((await selfUpdater.verifyFileDigest(tmpFile, ymlSpec)).ok, true);

      // Must NOT fall back to top-level AppImage sha512 when looking up a .deb asset
      const linuxYml = `
version: 2.6.0
files:
  - url: WordNest-2.6.0.AppImage
    sha512: ${expectedSha512B64}
path: WordNest-2.6.0.AppImage
sha512: ${expectedSha512B64}
`;
      assert.equal(selfUpdater.parseLatestYmlSha512(linuxYml, 'wordnest_2.6.0_amd64.deb'), null);

      // Tamper 1 byte -> must fail verification
      fs.writeFileSync(tmpFile, Buffer.from('wordnest-TAMPERED-release-binary-payload'));
      assert.equal((await selfUpdater.verifyFileDigest(tmpFile, sha256Spec)).ok, false);
      assert.equal((await selfUpdater.verifyFileDigest(tmpFile, ymlSpec)).ok, false);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  it('handles Linux .deb pkexec install success, user cancel (126), missing pkexec, and fail-closed digest requirement', async () => {
    const fakeHex = 'a'.repeat(64);
    const validSpec = { algo: 'sha256', encoding: 'hex', expected: fakeHex };

    // Fail-closed when expectedSpec is missing or invalid (T8-15)
    await assert.rejects(
      () =>
        selfUpdater.installLinuxDebPackage('/tmp/wordnest_2.6.1_amd64.deb', {
          noNewPrivs: false,
          execFileRunner: async () => {
            throw new Error('should not execute pkexec without expectedSpec');
          },
        }),
      /expectedSpec|toàn vẹn/i
    );

    const calls: Array<{ cmd: string; args: string[] }> = [];
    const okRes = await selfUpdater.installLinuxDebPackage('/tmp/wordnest_2.6.1_amd64.deb', {
      expectedSpec: validSpec,
      noNewPrivs: false,
      execFileRunner: async (cmd: string, args: string[]) => {
        calls.push({ cmd, args });
        return { error: null, code: 0, errnoCode: null, stdout: 'Setting up wordnest', stderr: '' };
      },
    });
    assert.equal(okRes.ok, true);
    assert.equal(calls[0].cmd, 'pkexec');
    assert.equal(calls[0].args[0], '/bin/sh');

    const cancelRes = await selfUpdater.installLinuxDebPackage('/tmp/wordnest_2.6.1_amd64.deb', {
      expectedSpec: validSpec,
      noNewPrivs: false,
      execFileRunner: async () => ({
        error: new Error('cancelled'),
        code: 126,
        errnoCode: null,
        stdout: '',
        stderr: 'Request dismissed',
      }),
    });
    assert.equal(cancelRes.ok, false);
    assert.equal(cancelRes.cancelled, true);

    const missingRes = await selfUpdater.installLinuxDebPackage('/tmp/wordnest_2.6.1_amd64.deb', {
      expectedSpec: validSpec,
      noNewPrivs: false,
      execFileRunner: async () => ({
        error: new Error('ENOENT'),
        code: 1,
        errnoCode: 'ENOENT',
        stdout: '',
        stderr: '',
      }),
    });
    assert.equal(missingRes.ok, false);
    assert.ok(missingRes.error?.includes('pkexec'));

    // With expectedSpec, pkexec runs the root-verified copy+sha256+install script (closes TOCTOU)
    const verifiedCalls: Array<{ cmd: string; args: string[] }> = [];
    const verifiedRes = await selfUpdater.installLinuxDebPackage('/private/wordnest_2.6.5_amd64.deb', {
      expectedSpec: validSpec,
      noNewPrivs: false,
      execFileRunner: async (cmd: string, args: string[]) => {
        verifiedCalls.push({ cmd, args });
        return { error: null, code: 0, errnoCode: null, stdout: '', stderr: '' };
      },
    });
    assert.equal(verifiedRes.ok, true);
    assert.equal(verifiedCalls[0].cmd, 'pkexec');
    assert.equal(verifiedCalls[0].args[0], '/bin/sh');
    assert.equal(verifiedCalls[0].args[4], '/private/wordnest_2.6.5_amd64.deb');
    assert.equal(verifiedCalls[0].args[5], 'sha256');
    assert.equal(verifiedCalls[0].args[6], fakeHex);

    // When Electron sets PR_SET_NO_NEW_PRIVS=1, dispatches pkexec cleanly via systemd-run --user
    const nnpCalls: Array<{ cmd: string; args: string[] }> = [];
    const nnpRes = await selfUpdater.installLinuxDebPackage('/private/wordnest_2.7.0_amd64.deb', {
      expectedSpec: validSpec,
      noNewPrivs: true,
      execFileRunner: async (cmd: string, args: string[]) => {
        nnpCalls.push({ cmd, args });
        return { error: null, code: 0, errnoCode: null, stdout: '', stderr: '' };
      },
    });
    assert.equal(nnpRes.ok, true);
    assert.equal(nnpCalls[0].cmd, 'systemd-run');
    assert.ok(nnpCalls[0].args.includes('--user'));
    assert.ok(nnpCalls[0].args.includes('--wait'));
    assert.ok(nnpCalls[0].args.includes('pkexec'));
    assert.ok(nnpCalls[0].args.includes('/private/wordnest_2.7.0_amd64.deb'));
  });

  it('prepares macOS atomic .app swap using env vars (zero shell interpolation) and flushes before exit', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-mac-swap-test-'));
    const targetApp = path.join(tmpRoot, 'WordNest.app');
    fs.mkdirSync(path.join(targetApp, 'Contents', 'MacOS'), { recursive: true });
    const fakeZip = path.join(tmpRoot, 'update.zip');
    fs.writeFileSync(fakeZip, 'fake-zip');
    const fakeZipSpec = {
      algo: 'sha256',
      encoding: 'hex',
      expected: crypto.createHash('sha256').update('fake-zip').digest('hex'),
    };

    let flushed = false;
    let spawnedCmd = '';
    let spawnedEnv: Record<string, string | undefined> = {};

    try {
      const res = await selfUpdater.installMacZipUpdate({
        zipPath: fakeZip,
        targetAppPath: targetApp,
        expectedSpec: fakeZipSpec,
        pid: 42424,
        onBeforeExit: async () => {
          flushed = true;
        },
        execFileRunner: async (cmd: string, args: string[]) => {
          if (cmd === '/usr/bin/ditto') {
            const stageDir = args[2];
            fs.mkdirSync(path.join(stageDir, 'WordNest.app', 'Contents', 'MacOS'), {
              recursive: true,
            });
          }
          return { error: null, code: 0, errnoCode: null, stdout: '', stderr: '' };
        },
        spawnImpl: (cmd: string, _args: string[], opts: { env: Record<string, string> }) => {
          spawnedCmd = cmd;
          spawnedEnv = opts.env;
          return { unref() {} };
        },
      });

      assert.equal(res.ok, true);
      assert.equal(res.shouldExitNow, true);
      assert.equal(flushed, true);
      assert.equal(spawnedCmd, '/bin/sh');
      assert.equal(spawnedEnv.WN_OLD_PID, '42424');
      assert.equal(spawnedEnv.WN_TARGET_APP, targetApp);
      assert.ok(spawnedEnv.WN_NEW_APP?.endsWith('WordNest.app'));
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('resolves macOS LSUIElement Helper binary to prevent stray black exec Dock icon', () => {
    const macMain = '/Applications/WordNest.app/Contents/MacOS/WordNest';
    const macHelper =
      '/Applications/WordNest.app/Contents/Frameworks/WordNest Helper.app/Contents/MacOS/WordNest Helper';

    assert.equal(
      selfUpdater.resolveEmbeddedNodeExecPath({
        platform: 'darwin',
        execPath: macMain,
        existsSync: (p: string) => p === macHelper,
      }),
      macHelper
    );

    // Falls back safely when Helper binary is absent or on Linux/Windows
    assert.equal(
      selfUpdater.resolveEmbeddedNodeExecPath({
        platform: 'darwin',
        execPath: macMain,
        existsSync: () => false,
      }),
      macMain
    );
    assert.equal(
      selfUpdater.resolveEmbeddedNodeExecPath({
        platform: 'linux',
        execPath: '/opt/WordNest/wordnest',
        existsSync: () => true,
      }),
      '/opt/WordNest/wordnest'
    );
  });
});
