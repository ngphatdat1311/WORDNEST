import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  QUALIFICATION_STATES,
  deriveUserPartitionHash,
} = require('../electron/durable-storage.js');
const { createStorageAndVaultIpc } = require('../electron/ipc-storage.js');
const { setupPdfExamsIpc } = require('../electron/ipc-exams.js');

function createMockIpcMain() {
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  const listeners = new Map<string, (...args: unknown[]) => unknown>();
  return {
    handlers,
    listeners,
    handle(channel: string, fn: (...args: unknown[]) => unknown) {
      handlers.set(channel, fn);
    },
    on(channel: string, fn: (...args: unknown[]) => unknown) {
      listeners.set(channel, fn);
    },
  };
}

describe('W2A-S2 Electron IPC Security, Partition Isolation, Vault Timer Cancel & Cache Purge', () => {
  it('rejects untrusted IPC senders and path traversal uidHash across all account, storage, PDF, and quarantine channels', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-ipc-sec-'));
    try {
      const ipcMain = createMockIpcMain();
      let trusted = false;
      const mockApp = {
        getPath: (name: string) => path.join(tmpDir, name),
        getVersion: () => '3.0.0',
      };

      const storageIpc = createStorageAndVaultIpc({
        ipcMain,
        app: mockApp,
        dialog: {},
        shell: {},
        safeStorage: null,
        isTrustedIpcSender: () => trusted,
      });
      storageIpc.registerStorageHandlers();
      storageIpc.registerVaultHandlers();
      setupPdfExamsIpc({
        ipcMain,
        userDataDir: path.join(tmpDir, 'userData'),
        isTrustedIpcSender: () => trusted,
      });

      // Untrusted sender MUST be rejected on every new & existing IPC channel
      const setPart = ipcMain.handlers.get('wordnest:partition-set-active')!;
      const lockPart = ipcMain.handlers.get('wordnest:partition-lock')!;
      const delPart = ipcMain.handlers.get('wordnest:partition-delete')!;
      const clearCache = ipcMain.handlers.get('wordnest:session-clear-http-cache')!;
      const qStatus = ipcMain.handlers.get('wordnest:legacy-quarantine-status')!;
      const qClaim = ipcMain.handlers.get('wordnest:legacy-quarantine-claim')!;
      const qualStatus = ipcMain.handlers.get('wordnest:durability-qualification-status')!;
      const purgeSync = ipcMain.listeners.get('wordnest:session-begin-purge-sync')!;

      assert.equal((await setPart({}, deriveUserPartitionHash('u1')) as { ok: boolean }).ok, false);
      assert.equal((await lockPart({}, {}) as { ok: boolean }).ok, false);
      assert.equal((await delPart({}, { confirmDelete: true }) as { ok: boolean }).ok, false);
      assert.equal((await clearCache({}) as { ok: boolean }).ok, false);
      assert.equal(await qStatus({}), null);
      assert.equal((await qClaim({}, { confirmedOwnerIdentifier: 'a' }) as { ok: boolean }).ok, false);
      assert.equal(await qualStatus({}), null);
      const untrustedEv: { returnValue?: unknown } = {};
      purgeSync(untrustedEv);
      assert.equal(untrustedEv.returnValue, false);

      // Trusted sender with path traversal / invalid uidHash MUST be rejected
      trusted = true;
      for (const badUid of ['../etc/passwd', '../../root', 'not-hex-uid', 'short', 'a/b', '']) {
        const res = (await setPart({}, badUid)) as { ok: boolean; error?: string };
        assert.equal(res.ok, false, `Invalid uidHash "${badUid}" must be rejected`);
      }

      // Production bootstrap in ipc-storage.js ALWAYS resolves to UnimplementedApprovalVerifier (UNVERIFIED)
      const qualEvidence = (await qualStatus({})) as {
        qualificationState: string;
        durabilityMode: string;
        hardwarePowerLossVerified: boolean;
      };
      assert.equal(qualEvidence.qualificationState, QUALIFICATION_STATES.PROFILE_NOT_SELECTED);
      assert.equal(qualEvidence.durabilityMode, 'UNVERIFIED');
      assert.equal(qualEvidence.hardwarePowerLossVerified, false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('synchronously cancels vaultDebounceTimer on begin-purge/lock/switch, isolates PDFs per user, and clears Chromium defaultSession cache', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-ipc-iso-'));
    try {
      const ipcMain = createMockIpcMain();
      let cacheCleared = false;
      let swStorageCleared = false;
      let vaultWriteCount = 0;

      const mockApp = {
        getPath: (name: string) => path.join(tmpDir, name),
        getVersion: () => '3.0.0',
      };
      const mockSession = {
        defaultSession: {
          clearCache: async () => {
            cacheCleared = true;
          },
          clearStorageData: async () => {
            swStorageCleared = true;
          },
        },
      };
      const mockVault = {
        getStatus: () => ({ configured: true, enabled: true, locked: false, vaultDir: path.join(tmpDir, 'v') }),
        setActivePartition: () => {},
        writeContinuousBackup: () => {
          vaultWriteCount += 1;
          return { ok: true };
        },
      };

      const storageIpc = createStorageAndVaultIpc({
        ipcMain,
        app: mockApp,
        dialog: {},
        shell: {},
        safeStorage: null,
        session: mockSession,
        backupVault: mockVault,
        isTrustedIpcSender: () => true,
      });
      storageIpc.registerStorageHandlers();
      setupPdfExamsIpc({
        ipcMain,
        userDataDir: path.join(tmpDir, 'userData'),
        isTrustedIpcSender: () => true,
      });

      const setPart = ipcMain.handlers.get('wordnest:partition-set-active')!;
      const lockPart = ipcMain.handlers.get('wordnest:partition-lock')!;
      const storageSet = ipcMain.handlers.get('wordnest:storage-set')!;
      const clearCache = ipcMain.handlers.get('wordnest:session-clear-http-cache')!;
      const purgeSync = ipcMain.listeners.get('wordnest:session-begin-purge-sync')!;
      const pdfSave = ipcMain.handlers.get('wordnest:pdf-exams-save')!;
      const pdfList = ipcMain.handlers.get('wordnest:pdf-exams-list')!;
      const pdfLoad = ipcMain.handlers.get('wordnest:pdf-exams-load-bytes')!;

      // While locked, storage-set and pdf-exams-save fail closed
      await assert.rejects(
        () => Promise.resolve(storageSet({}, 'wordnest-v2-storage', '{"ok":true}')),
        /PARTITION_LOCKED/
      );
      assert.equal(
        ((await pdfSave({}, { id: 'exam_locked', title: 'Locked' }, null)) as { error?: string }).error,
        'PARTITION_LOCKED'
      );

      // Mount User A
      const uidA = deriveUserPartitionHash('user-a');
      const uidB = deriveUserPartitionHash('user-b');
      assert.equal(((await setPart({}, uidA)) as { ok: boolean }).ok, true);

      // Trigger debounced vault write, then synchronously cancel via begin-purge-sync
      assert.equal(await storageSet({}, 'wordnest-v2-storage', '{"state":{"words":[]}}'), true);
      assert.equal(storageIpc.hasPendingVaultTimer(), true);
      const syncEv: { returnValue?: unknown } = {};
      purgeSync(syncEv);
      assert.equal(syncEv.returnValue, true);
      assert.equal(storageIpc.hasPendingVaultTimer(), false, 'vaultDebounceTimer MUST be cancelled synchronously');
      assert.equal(vaultWriteCount, 0);

      // Save PDF under User A
      const pdfBytesA = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
      assert.equal(
        ((await pdfSave({}, { id: 'exam_a', title: 'User A PDF', pdfStorageId: 'pdf_a' }, pdfBytesA)) as { ok: boolean }).ok,
        true
      );
      assert.equal(((await pdfList({})) as unknown[]).length, 1);
      assert.ok(await pdfLoad({}, 'pdf_a'));

      // Switch to User B -> User B sees ZERO of User A's PDFs
      assert.equal(((await setPart({}, uidB)) as { ok: boolean }).ok, true);
      assert.equal(((await pdfList({})) as unknown[]).length, 0);
      assert.equal(await pdfLoad({}, 'pdf_a'), null);

      // Lock partition -> fails closed again
      assert.equal(((await lockPart({}, {})) as { ok: boolean }).ok, true);
      assert.equal(((await pdfList({})) as unknown[]).length, 0);

      // Clear Chromium HTTP & SW cache
      assert.equal(((await clearCache({})) as { ok: boolean }).ok, true);
      assert.equal(cacheCleared, true);
      assert.equal(swStorageCleared, true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
