'use strict';

const fs = require('fs');
const path = require('path');
const {
  getActivePartitionUidHash,
  isValidUidHash,
  resolveUserPartitionDir,
} = require('./durable-storage');

const MAX_EXAM_JSON_BYTES = 32 * 1024 * 1024; // 32 MiB JSON payload guard (T8-16)
const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MiB PDF binary cap

function sanitizeExamFileId(raw) {
  const s = String(raw || '').trim();
  if (!/^[a-zA-Z0-9_-]{2,96}$/.test(s)) return null;
  return s;
}

function validateExamJsonSize(serializedJson, maxBytes = MAX_EXAM_JSON_BYTES) {
  const bytes = Buffer.byteLength(serializedJson, 'utf8');
  if (bytes > maxBytes) {
    const maxMb = Math.max(1, Math.round((maxBytes / (1024 * 1024)) * 10) / 10);
    return {
      ok: false,
      bytes,
      error: `Dữ liệu JSON đề thi vượt quá giới hạn ${maxMb}MB (${bytes} > ${maxBytes} bytes).`,
    };
  }
  return { ok: true, bytes };
}

function setupPdfExamsIpc({
  ipcMain,
  userDataDir,
  isTrustedIpcSender,
  getActiveUidHash = () => getActivePartitionUidHash(userDataDir),
  maxJsonBytes = MAX_EXAM_JSON_BYTES,
  maxPdfBytes = MAX_PDF_BYTES,
}) {
  function resolveActiveExamsDir() {
    const uidHash = typeof getActiveUidHash === 'function' ? getActiveUidHash() : null;
    if (!isValidUidHash(uidHash)) {
      return null;
    }
    const partitionDir = resolveUserPartitionDir(userDataDir, uidHash);
    return path.join(partitionDir, 'exams');
  }

  function ensureActiveDir() {
    const examsDir = resolveActiveExamsDir();
    if (!examsDir) return null;
    if (!fs.existsSync(examsDir)) {
      fs.mkdirSync(examsDir, { recursive: true, mode: 0o700 });
    }
    return examsDir;
  }

  ipcMain.handle('wordnest:pdf-exams-list', (event) => {
    if (!isTrustedIpcSender(event)) return [];
    const examsDir = resolveActiveExamsDir();
    if (!examsDir) return [];
    try {
      if (!fs.existsSync(examsDir)) return [];
      const papers = [];
      for (const file of fs.readdirSync(examsDir)) {
        if (!file.endsWith('.meta.json')) continue;
        try {
          const raw = fs.readFileSync(path.join(examsDir, file), 'utf8');
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && typeof parsed.id === 'string') {
            papers.push(parsed);
          }
        } catch {
          // Skip corrupt metadata entry
        }
      }
      papers.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      return papers;
    } catch {
      return [];
    }
  });

  ipcMain.handle('wordnest:pdf-exams-save', (event, paper, bytes) => {
    if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
    if (!paper || typeof paper !== 'object') return { ok: false, error: 'Invalid paper' };
    const safeId = sanitizeExamFileId(paper.id);
    if (!safeId) return { ok: false, error: 'Invalid exam ID' };
    const safeStorageId = paper.pdfStorageId ? sanitizeExamFileId(paper.pdfStorageId) : null;
    if (paper.pdfStorageId && !safeStorageId) {
      return { ok: false, error: 'Invalid pdfStorageId' };
    }

    try {
      const metaJson = JSON.stringify(paper);
      const jsonSizeCheck = validateExamJsonSize(metaJson, maxJsonBytes);
      if (!jsonSizeCheck.ok) {
        return { ok: false, error: jsonSizeCheck.error };
      }

      const examsDir = ensureActiveDir();
      if (!examsDir) {
        return { ok: false, error: 'PARTITION_LOCKED' };
      }

      if (safeStorageId && bytes) {
        const buf = Buffer.isBuffer(bytes)
          ? bytes
          : bytes instanceof Uint8Array
            ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
            : bytes instanceof ArrayBuffer
              ? Buffer.from(bytes)
              : null;
        if (!buf || buf.byteLength === 0 || buf.byteLength > maxPdfBytes) {
          return { ok: false, error: 'Tệp PDF vượt quá giới hạn 50MB hoặc trống.' };
        }
        const pdfPath = path.join(examsDir, `${safeStorageId}.pdf`);
        const tmpPdf = `${pdfPath}.${Date.now()}.tmp`;
        fs.writeFileSync(tmpPdf, buf, { mode: 0o600 });
        fs.renameSync(tmpPdf, pdfPath);
      }

      const metaPath = path.join(examsDir, `${safeId}.meta.json`);
      const tmpMeta = `${metaPath}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpMeta, metaJson, { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpMeta, metaPath);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Lỗi lưu PDF.' };
    }
  });

  ipcMain.handle('wordnest:pdf-exams-load-bytes', (event, storageId) => {
    if (!isTrustedIpcSender(event)) return null;
    const examsDir = resolveActiveExamsDir();
    if (!examsDir) return null;
    const safeStorageId = sanitizeExamFileId(storageId);
    if (!safeStorageId) return null;
    try {
      const pdfPath = path.join(examsDir, `${safeStorageId}.pdf`);
      if (!fs.existsSync(pdfPath)) return null;
      const buf = fs.readFileSync(pdfPath);
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    } catch {
      return null;
    }
  });

  ipcMain.handle('wordnest:pdf-exams-remove', (event, examId, storageId) => {
    if (!isTrustedIpcSender(event)) return { ok: false };
    const examsDir = resolveActiveExamsDir();
    if (!examsDir) return { ok: false, error: 'PARTITION_LOCKED' };
    const safeId = sanitizeExamFileId(examId);
    const safeStorageId = storageId ? sanitizeExamFileId(storageId) : null;
    try {
      if (safeId) {
        const metaPath = path.join(examsDir, `${safeId}.meta.json`);
        if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      }
      if (safeStorageId) {
        const pdfPath = path.join(examsDir, `${safeStorageId}.pdf`);
        if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
      }
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });

  ipcMain.handle('wordnest:pdf-exams-update-meta', (event, examId, patch) => {
    if (!isTrustedIpcSender(event)) return { ok: false };
    const examsDir = resolveActiveExamsDir();
    if (!examsDir) return { ok: false, error: 'PARTITION_LOCKED' };
    const safeId = sanitizeExamFileId(examId);
    if (!safeId || !patch || typeof patch !== 'object') return { ok: false };
    try {
      const metaPath = path.join(examsDir, `${safeId}.meta.json`);
      if (!fs.existsSync(metaPath)) return { ok: false };
      const existing = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const updated = { ...existing };
      if (typeof patch.latexSource === 'string' && patch.latexSource.trim()) {
        updated.latexSource = patch.latexSource.trim();
      }
      if (
        typeof patch.ocrPageNumber === 'number' &&
        Number.isFinite(patch.ocrPageNumber) &&
        typeof patch.ocrText === 'string' &&
        patch.ocrText.trim()
      ) {
        updated.ocrPagesText = {
          ...(existing.ocrPagesText || {}),
          [Math.max(1, Math.round(patch.ocrPageNumber))]: patch.ocrText.trim(),
        };
      }
      const updatedJson = JSON.stringify(updated);
      const sizeCheck = validateExamJsonSize(updatedJson, maxJsonBytes);
      if (!sizeCheck.ok) {
        return { ok: false, error: sizeCheck.error };
      }
      const tmpMeta = `${metaPath}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpMeta, updatedJson, { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpMeta, metaPath);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });
}

module.exports = {
  MAX_EXAM_JSON_BYTES,
  MAX_PDF_BYTES,
  sanitizeExamFileId,
  setupPdfExamsIpc,
  validateExamJsonSize,
};
