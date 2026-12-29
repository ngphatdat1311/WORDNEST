import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createDesktopSecretStore } = require('../electron/secret-store.js');

function createMockSafeStorage({ available = true, backend = 'gnome_libsecret' } = {}) {
  return {
    isEncryptionAvailable: () => available,
    getSelectedStorageBackend: () => backend,
    encryptString: (plain: string) => Buffer.from(`ENC:${Buffer.from(plain, 'utf8').toString('base64')}`, 'utf8'),
    decryptString: (buf: Buffer) => {
      const str = buf.toString('utf8');
      if (!str.startsWith('ENC:')) throw new Error('Invalid ciphertext');
      return Buffer.from(str.slice(4), 'base64').toString('utf8');
    },
  };
}

describe('Desktop Encrypted Secret Store (safeStorage)', () => {
  it('strips tokens & Gemini key from persisted storage JSON, seals them encrypted, and rehydrates cleanly', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-secret-store-'));
    try {
      const secretStore = createDesktopSecretStore({
        userDataDir: tmpDir,
        safeStorage: createMockSafeStorage(),
      });

      const rawPayload = JSON.stringify({
        state: {
          theme: 'dark',
          words: [{ id: 'w1', word: 'resilient' }],
          cloudSync: {
            enabled: true,
            authMode: 'account',
            userId: 'user-123',
            accessToken: 'eyJhbGciOiJIUzI1NiJ9.access',
            refreshToken: 'refresh-secret-token-xyz',
            geminiApiKey: 'AIzaSyTestSecretKey1234567890',
          },
        },
        version: 0,
      });

      const scrubbed = secretStore.stripAndSealFromStorageJson(rawPayload);
      // Plaintext JSON written to durableStorage / backups must NEVER contain raw secrets
      assert.equal(scrubbed.includes('eyJhbGciOiJIUzI1NiJ9.access'), false);
      assert.equal(scrubbed.includes('refresh-secret-token-xyz'), false);
      assert.equal(scrubbed.includes('AIzaSyTestSecretKey1234567890'), false);
      assert.equal(fs.existsSync(secretStore.secretsPath), true);

      if (process.platform !== 'win32') {
        const mode = fs.statSync(secretStore.secretsPath).mode & 0o777;
        assert.equal(mode, 0o600);
      }

      // Reading back re-injects all 3 secrets transparently for renderer hydration
      const rehydrated = secretStore.rehydrateIntoStorageJson(scrubbed);
      const parsed = JSON.parse(rehydrated);
      assert.equal(parsed.state.cloudSync.accessToken, 'eyJhbGciOiJIUzI1NiJ9.access');
      assert.equal(parsed.state.cloudSync.refreshToken, 'refresh-secret-token-xyz');
      assert.equal(parsed.state.cloudSync.geminiApiKey, 'AIzaSyTestSecretKey1234567890');
      assert.equal(parsed.state.cloudSync.userId, 'user-123');
      assert.equal(parsed.state.words.length, 1);

      // Clearing secrets removes the encrypted file cleanly
      const clearedJson = secretStore.stripAndSealFromStorageJson(
        JSON.stringify({
          state: {
            cloudSync: {
              enabled: false,
              accessToken: '',
              refreshToken: '',
              geminiApiKey: '',
            },
          },
        })
      );
      assert.equal(fs.existsSync(secretStore.secretsPath), false);
      assert.equal(JSON.parse(clearedJson).state.cloudSync.accessToken, '');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('migrates legacy plaintext secrets on first read and fails closed by scrubbing when Linux basic_text backend is active (SEC-06)', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-secret-legacy-'));
    try {
      const legacyJson = JSON.stringify({
        state: {
          cloudSync: {
            accessToken: 'legacy-access-token',
            refreshToken: 'legacy-refresh-token',
            geminiApiKey: 'AIzaSyLegacyKey9876543210',
          },
        },
      });

      const strongStore = createDesktopSecretStore({
        userDataDir: tmpDir,
        safeStorage: createMockSafeStorage({ available: true, backend: 'gnome_libsecret' }),
      });

      // First read of legacy plaintext file transparently seals into encrypted file
      const readBack = strongStore.rehydrateIntoStorageJson(legacyJson);
      assert.equal(JSON.parse(readBack).state.cloudSync.accessToken, 'legacy-access-token');
      assert.equal(fs.existsSync(strongStore.secretsPath), true);

      // SEC-06: On Linux with weak basic_text backend, fail closed by scrubbing secrets so plaintext never lands on disk
      const weakStore = createDesktopSecretStore({
        userDataDir: tmpDir,
        safeStorage: createMockSafeStorage({ available: true, backend: 'basic_text' }),
      });
      if (process.platform === 'linux') {
        assert.equal(weakStore.canEncrypt(), false);
        const scrubbed = JSON.parse(weakStore.stripAndSealFromStorageJson(legacyJson));
        assert.equal(scrubbed.state.cloudSync.accessToken, '');
        assert.equal(scrubbed.state.cloudSync.refreshToken, '');
        assert.equal(scrubbed.state.cloudSync.geminiApiKey, '');
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('scrubSecretsOnly blanks secrets without deleting sealed wordnest-secrets.enc (H-1)', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-secret-scrub-'));
    try {
      const store = createDesktopSecretStore({
        userDataDir: tmpDir,
        safeStorage: createMockSafeStorage({ available: true, backend: 'gnome_libsecret' }),
      });
      const initialJson = JSON.stringify({
        state: {
          cloudSync: {
            accessToken: 'tok-abc-123',
            refreshToken: 'ref-xyz-456',
            geminiApiKey: 'AIzaSySecretKey1234567890',
          },
        },
      });
      const scrubbed = store.stripAndSealFromStorageJson(initialJson);
      assert.equal(fs.existsSync(store.secretsPath), true);

      // Calling scrubSecretsOnly on ALREADY-SCRUBBED disk JSON (as in vault-setup / pre-update flush)
      // MUST NOT delete wordnest-secrets.enc!
      const afterBackupScrub = store.scrubSecretsOnly(scrubbed);
      assert.equal(fs.existsSync(store.secretsPath), true);
      assert.equal(JSON.parse(afterBackupScrub).state.cloudSync.accessToken, '');

      // Rehydrating still restores all sealed tokens intact
      const rehydrated = JSON.parse(store.rehydrateIntoStorageJson(scrubbed));
      assert.equal(rehydrated.state.cloudSync.accessToken, 'tok-abc-123');
      assert.equal(rehydrated.state.cloudSync.refreshToken, 'ref-xyz-456');
      assert.equal(rehydrated.state.cloudSync.geminiApiKey, 'AIzaSySecretKey1234567890');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
