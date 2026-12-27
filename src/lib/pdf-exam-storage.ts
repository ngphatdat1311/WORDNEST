import type { ExamPaper, ExamQuestion, ExamQuestionType, ExamTrack } from '../types/exam.ts';
import type { WordNestDesktopPdfExamsBridge } from '../types/window.d.ts';

const DB_NAME = 'wordnest_pdf_exams_v1';
const DB_VERSION = 1;
const STORE_PAPERS = 'papers';
const STORE_BLOBS = 'blobs';

export type CustomSheetPreset = 'auto_from_key' | 'mcq_abcd' | 'tfng' | 'gap_fill';

function normalizeParsedToken(raw: string): string {
  const trimmed = raw.trim().replace(/^[(\[]+|[)\].;,]+$/g, '').trim();
  if (!trimmed) return '';
  const upper = trimmed.toUpperCase();
  if (upper === 'T' || upper === 'TRUE') return 'TRUE';
  if (upper === 'F' || upper === 'FALSE') return 'FALSE';
  if (upper === 'NG' || upper === 'NOT GIVEN' || upper === 'NOTGIVEN') return 'NOT GIVEN';
  if (/^[A-D]$/.test(upper)) return upper;
  return trimmed;
}

/**
 * Parses a pasted answer key in any common format into a 1-indexed map { questionNumber -> answer }.
 * Supports:
 *  - Numbered pairs: "1. B  2. C  3: TRUE  4) NOT GIVEN  5: particulate"
 *  - One answer per line: "B\nC\nTRUE\nparticulate"
 *  - Space/comma-separated list: "A, B, C, D"
 *  - Compact letter blocks: "ABCD BCDA" (only when purely A-D groups)
 */
export function parseAnswerKeyText(raw: string, totalQuestions: number): Record<number, string> {
  const result: Record<number, string> = {};
  const cleaned = String(raw || '').trim();
  if (!cleaned || totalQuestions <= 0) return result;

  // Pattern 1: Explicit numbered format (e.g., "1. B", "2: NOT GIVEN", "Q3) solar power plants")
  const numberedRegex =
    /(?:^|[\s,;|])(?:Q)?(\d{1,3})\s*[:.)\-]\s*(NOT\s+GIVEN|TRUE|FALSE|NG|[A-Da-d](?=\s|$|[,;|])|[^\s,;|]+(?:\s+(?!(?:Q)?\d{1,3}\s*[:.)\-])[^\s,;|]+){0,3})/gi;
  const numberedMatches = Array.from(cleaned.matchAll(numberedRegex));
  if (numberedMatches.length > 0) {
    for (const m of numberedMatches) {
      const qNum = Number(m[1]);
      if (!Number.isFinite(qNum) || qNum < 1 || qNum > totalQuestions) continue;
      // Avoid swallowing the next "2:" if multiple tokens were matched
      const rawAns = String(m[2] || '').replace(/\s+(?:Q)?\d{1,3}\s*[:.)\-].*$/i, '');
      const norm = normalizeParsedToken(rawAns);
      if (norm) result[qNum] = norm;
    }
    if (Object.keys(result).length > 0) return result;
  }

  // Pattern 2: Compact pure A-D letter string (e.g. "ABCDC BAAD")
  const compactCheck = cleaned.replace(/[\s,;|]+/g, '');
  if (/^[A-Da-d]{2,}$/.test(compactCheck) && compactCheck.length >= Math.min(4, totalQuestions)) {
    const tokens = cleaned.split(/[\s,;|]+/).filter(Boolean);
    const allSingleLetters = tokens.every((t) => /^[A-Da-d]$/.test(t));
    if (!allSingleLetters) {
      for (let i = 0; i < Math.min(compactCheck.length, totalQuestions); i++) {
        result[i + 1] = compactCheck[i].toUpperCase();
      }
      return result;
    }
  }

  // Pattern 3: Line-by-line (preserves multi-word answers like "NOT GIVEN" or "wind tunnels")
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length >= 2) {
    for (let i = 0; i < Math.min(lines.length, totalQuestions); i++) {
      const norm = normalizeParsedToken(lines[i]);
      if (norm) result[i + 1] = norm;
    }
    return result;
  }

  // Pattern 4: Single line separated by comma/semicolon/spaces
  const parts = cleaned
    .replace(/\bNOT\s+GIVEN\b/gi, 'NOTGIVEN')
    .split(/[\s,;|]+/)
    .filter(Boolean);
  for (let i = 0; i < Math.min(parts.length, totalQuestions); i++) {
    const norm = normalizeParsedToken(parts[i]);
    if (norm) result[i + 1] = norm;
  }

  return result;
}

function inferQuestionType(preset: CustomSheetPreset, answer: string): ExamQuestionType {
  if (preset === 'mcq_abcd') return 'mcq';
  if (preset === 'tfng') return 'tfng';
  if (preset === 'gap_fill') return 'gap_fill';

  // auto_from_key
  const norm = answer.trim().toUpperCase();
  if (norm === 'TRUE' || norm === 'FALSE' || norm === 'NOT GIVEN') return 'tfng';
  if (/^[A-D]$/.test(norm)) return 'mcq';
  if (norm.length > 1) return 'gap_fill';
  return 'mcq';
}

export function buildCustomPdfExamPaper(params: {
  id?: string;
  storageId: string;
  title: string;
  track: ExamTrack;
  durationMin: number;
  totalQuestions: number;
  startNumber?: number;
  preset: CustomSheetPreset;
  answerKeyRaw?: string;
  pageCount: number;
  isScanned: boolean;
  fileName: string;
}): ExamPaper {
  const safeTotal = Math.max(1, Math.min(200, Math.round(params.totalQuestions || 10)));
  const startNum = Math.max(1, Math.round(params.startNumber || 1));
  const parsedKeys = parseAnswerKeyText(params.answerKeyRaw || '', startNum + safeTotal - 1);
  const examId = params.id || `pdf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  // Decide globally whether keys are numbered starting at startNum or 1-indexed
  const hasExplicitRangeKeys =
    startNum > 1 &&
    Object.keys(parsedKeys).some((k) => {
      const n = Number(k);
      return n >= startNum && n <= startNum + safeTotal - 1;
    });

  const questions: ExamQuestion[] = [];
  for (let i = 0; i < safeTotal; i++) {
    const num = startNum + i;
    const keyedAns =
      (startNum === 1 || hasExplicitRangeKeys ? parsedKeys[num] : parsedKeys[i + 1]) || '';
    const qType = inferQuestionType(params.preset, keyedAns);
    const hasKey = Boolean(keyedAns);

    const options =
      qType === 'tfng'
        ? [
            { id: 'TRUE', label: 'TRUE', text: 'TRUE' },
            { id: 'FALSE', label: 'FALSE', text: 'FALSE' },
            { id: 'NOT GIVEN', label: 'NOT GIVEN', text: 'NOT GIVEN' },
          ]
        : qType === 'mcq'
          ? [
              { id: 'A', label: 'A', text: 'Đáp án A' },
              { id: 'B', label: 'B', text: 'Đáp án B' },
              { id: 'C', label: 'C', text: 'Đáp án C' },
              { id: 'D', label: 'D', text: 'Đáp án D' },
            ]
          : undefined;

    questions.push({
      id: `${examId}_q${num}`,
      number: num,
      partLabel:
        params.track === 'ielts_academic'
          ? `PDF IELTS · Câu ${num}`
          : `PDF TOEIC · Câu ${num}`,
      type: qType,
      prompt: `Câu ${num} (xem nội dung chi tiết trên đề PDF bên trái)`,
      options,
      correctAnswer: keyedAns,
      acceptedAnswers: qType === 'gap_fill' && keyedAns ? [keyedAns] : undefined,
      hasAnswerKey: hasKey,
      skillTags: [params.track === 'ielts_academic' ? 'ielts_pdf' : 'toeic_pdf'],
      socraticHintVi:
        'Bạn nhìn kỹ từ khóa trong câu hỏi trên đề PDF bên trái, rồi dò sang đoạn tương ứng và gạch chân dẫn chứng nha. Cần mình phân tích trực tiếp câu này, cứ nhắn hoặc bấm Micro nói thẳng với mình!',
      explanationVi: hasKey
        ? `Đáp án chuẩn của câu ${num} là <en>${keyedAns}</en>. Nếu bạn muốn mình phân tích chi tiết tại sao chọn đáp án này từ trang PDF đang mở, cứ nhắn hỏi mình ngay bên dưới nha!`
        : `Đề PDF này chưa nhập sẵn đáp án chuẩn cho câu ${num}. Bạn cứ nhắn trực tiếp để mình đọc trang PDF bên trái và phân tích cùng bạn!`,
    });
  }

  const keyedCount = questions.filter((q) => q.hasAnswerKey).length;

  return {
    id: examId,
    track: params.track,
    title: params.title.trim() || params.fileName.replace(/\.pdf$/i, ''),
    subtitle: `${params.isScanned ? 'Bản scan PDF' : 'Đề PDF'} · ${params.pageCount} trang · ${safeTotal} câu${
      keyedCount > 0 ? ` · ${keyedCount} đáp án` : ' · Tự do'
    }`,
    badge: params.track === 'ielts_academic' ? 'IELTS PDF' : 'TOEIC PDF',
    durationMin: Math.max(5, Math.min(180, Math.round(params.durationMin || 20))),
    levelLabel: params.isScanned ? 'PDF Scan · AI Vision' : 'PDF Tự nhập',
    description: `Tệp gốc: ${params.fileName}. Đọc trực tiếp bản PDF chuẩn bên trái và điền đáp án nhanh trên phiếu bên phải.`,
    pdfStorageId: params.storageId,
    pdfPageCount: params.pageCount,
    pdfIsScanned: params.isScanned,
    isCustomPdf: true,
    createdAt: new Date().toISOString(),
    passages: [],
    questions,
    vocabHighlights: [],
  };
}

// ── Origin-Independent Desktop Disk Bridge + IndexedDB Fallback ──────────────

function getDesktopPdfBridge(): WordNestDesktopPdfExamsBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.wordnestDesktop?.pdfExams;
}

// ── IndexedDB Persistence (Browser / PWA) ───────────────────────────────────

function openPdfExamDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB không khả dụng trên môi trường này.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PAPERS)) {
        db.createObjectStore(STORE_PAPERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
    };
    req.onblocked = () => {
      reject(new Error('Kho lưu trữ PDF đang bị tab khác khóa. Hãy đóng bớt tab trùng rồi thử lại.'));
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {
          // Ignore close error
        }
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error('Không thể mở kho lưu trữ PDF.'));
  });
}

export async function saveCustomPdfExam(paper: ExamPaper, pdfBytes: ArrayBuffer): Promise<void> {
  const desktopBridge = getDesktopPdfBridge();
  if (desktopBridge) {
    const res = await desktopBridge.save(paper, new Uint8Array(pdfBytes));
    if (!res?.ok) {
      throw new Error(res?.error || 'Lỗi lưu tệp PDF vào thư mục dữ liệu ứng dụng.');
    }
    return;
  }

  const db = await openPdfExamDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_PAPERS, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_PAPERS).put(paper);
      if (paper.pdfStorageId) {
        tx.objectStore(STORE_BLOBS).put(pdfBytes, paper.pdfStorageId);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Lỗi lưu tệp PDF vào máy.'));
      tx.onabort = () => reject(tx.error || new Error('Giao dịch lưu tệp PDF bị hủy (có thể do đầy bộ nhớ).'));
    });
  } finally {
    db.close();
  }
}

export async function listCustomPdfExams(): Promise<ExamPaper[]> {
  const desktopBridge = getDesktopPdfBridge();
  if (desktopBridge) {
    try {
      const diskItems = await desktopBridge.list();
      return Array.isArray(diskItems) ? diskItems : [];
    } catch {
      return [];
    }
  }

  if (typeof window === 'undefined' || !('indexedDB' in window)) return [];
  try {
    const db = await openPdfExamDb();
    try {
      return await new Promise<ExamPaper[]>((resolve, reject) => {
        const tx = db.transaction(STORE_PAPERS, 'readonly');
        const req = tx.objectStore(STORE_PAPERS).getAll();
        req.onsuccess = () => {
          const items = (req.result as ExamPaper[]) || [];
          items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          resolve(items);
        };
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('Đọc danh sách PDF bị hủy.'));
      });
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

export async function loadCustomPdfBytes(storageId: string): Promise<Uint8Array | null> {
  const desktopBridge = getDesktopPdfBridge();
  if (desktopBridge) {
    try {
      const diskBytes = await desktopBridge.loadBytes(storageId);
      if (diskBytes instanceof Uint8Array && diskBytes.byteLength > 0) {
        return new Uint8Array(diskBytes);
      }
    } catch {
      // Fallback to IndexedDB below for legacy desktop imports
    }
  }

  if (typeof window === 'undefined' || !('indexedDB' in window)) return null;
  try {
    const db = await openPdfExamDb();
    try {
      return await new Promise<Uint8Array | null>((resolve, reject) => {
        const tx = db.transaction(STORE_BLOBS, 'readonly');
        const req = tx.objectStore(STORE_BLOBS).get(storageId);
        req.onsuccess = () => {
          const res = req.result;
          if (!res) {
            resolve(null);
            return;
          }
          if (res instanceof Uint8Array) {
            resolve(new Uint8Array(res));
            return;
          }
          if (res instanceof ArrayBuffer) {
            resolve(new Uint8Array(res));
            return;
          }
          resolve(null);
        };
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('Đọc dữ liệu PDF bị hủy.'));
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function deleteCustomPdfExam(examId: string, storageId?: string): Promise<void> {
  const desktopBridge = getDesktopPdfBridge();
  if (desktopBridge) {
    await desktopBridge.remove(examId, storageId).catch(() => {});
    return;
  }

  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  const db = await openPdfExamDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_PAPERS, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_PAPERS).delete(examId);
      if (storageId) {
        tx.objectStore(STORE_BLOBS).delete(storageId);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Xóa PDF bị hủy.'));
    });
  } finally {
    db.close();
  }
}

export async function updateCustomPdfOcrText(
  examId: string,
  pageNumber: number,
  text: string
): Promise<void> {
  if (!examId || !text.trim()) return;
  const desktopBridge = getDesktopPdfBridge();
  if (desktopBridge) {
    await desktopBridge.updateMeta(examId, { ocrPageNumber: pageNumber, ocrText: text }).catch(() => {});
    return;
  }

  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const db = await openPdfExamDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_PAPERS], 'readwrite');
        const store = tx.objectStore(STORE_PAPERS);
        const getReq = store.get(examId);
        getReq.onsuccess = () => {
          const paper = getReq.result as ExamPaper | undefined;
          if (!paper) {
            resolve();
            return;
          }
          const updated: ExamPaper = {
            ...paper,
            ocrPagesText: {
              ...(paper.ocrPagesText || {}),
              [pageNumber]: text.trim(),
            },
          };
          store.put(updated);
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Lưu OCR PDF bị hủy.'));
      });
    } finally {
      db.close();
    }
  } catch {
    // Non-fatal persistence miss
  }
}

export async function updateCustomPdfLatex(
  examId: string,
  latexSource: string
): Promise<void> {
  if (!examId || !latexSource.trim()) return;
  const desktopBridge = getDesktopPdfBridge();
  if (desktopBridge) {
    await desktopBridge.updateMeta(examId, { latexSource }).catch(() => {});
    return;
  }

  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const db = await openPdfExamDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_PAPERS], 'readwrite');
        const store = tx.objectStore(STORE_PAPERS);
        const getReq = store.get(examId);
        getReq.onsuccess = () => {
          const paper = getReq.result as ExamPaper | undefined;
          if (!paper) {
            resolve();
            return;
          }
          store.put({
            ...paper,
            latexSource: latexSource.trim(),
          });
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Lưu LaTeX PDF bị hủy.'));
      });
    } finally {
      db.close();
    }
  } catch {
    // Non-fatal persistence miss
  }
}

/**
 * Clears all custom PDF exam metadata and binary blobs from Desktop bridge and IndexedDB
 * (`wordnest_pdf_exams_v1`) to guarantee cross-account isolation on logout/switch (MR-04).
 */
export async function clearAllCustomPdfExams(): Promise<void> {
  if (typeof window === 'undefined') return;

  const desktopBridge = getDesktopPdfBridge();
  if (desktopBridge) {
    try {
      const papers = await desktopBridge.list();
      if (Array.isArray(papers)) {
        await Promise.allSettled(
          papers.map((p) => desktopBridge.remove(p.id, p.pdfStorageId))
        );
      }
    } catch {
      // Best-effort desktop cleanup
    }
  }

  if (!('indexedDB' in window)) return;
  try {
    const db = await openPdfExamDb();
    try {
      await new Promise<void>((resolve) => {
        try {
          const storeNames = [STORE_PAPERS, STORE_BLOBS].filter((name) =>
            db.objectStoreNames.contains(name)
          );
          if (storeNames.length === 0) {
            resolve();
            return;
          }
          const tx = db.transaction(storeNames, 'readwrite');
          for (const storeName of storeNames) {
            tx.objectStore(storeName).clear();
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        } catch {
          resolve();
        }
      });
    } finally {
      db.close();
    }
  } catch {
    // Best-effort IDB cleanup
  }
}
