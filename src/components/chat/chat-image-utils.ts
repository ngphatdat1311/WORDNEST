export interface CompressedChatImage {
  dataUrl: string;
  width: number;
  height: number;
  approxBytes: number;
  fileName: string;
}

export const MAX_CHAT_IMAGE_INPUT_BYTES = 10 * 1024 * 1024;

const MAX_OUTPUT_DATA_URL_LENGTH = 850_000;

interface EncodeAttempt {
  maxDimension: number;
  mimeType: 'image/webp' | 'image/jpeg';
  quality: number;
}

const ENCODE_ATTEMPTS: readonly EncodeAttempt[] = [
  { maxDimension: 1600, mimeType: 'image/webp', quality: 0.9 },
  { maxDimension: 1600, mimeType: 'image/jpeg', quality: 0.88 },
  { maxDimension: 1600, mimeType: 'image/webp', quality: 0.82 },
  { maxDimension: 1600, mimeType: 'image/jpeg', quality: 0.8 },
  { maxDimension: 1280, mimeType: 'image/webp', quality: 0.82 },
  { maxDimension: 1280, mimeType: 'image/jpeg', quality: 0.78 },
  { maxDimension: 960, mimeType: 'image/webp', quality: 0.78 },
  { maxDimension: 960, mimeType: 'image/jpeg', quality: 0.72 },
  { maxDimension: 720, mimeType: 'image/jpeg', quality: 0.65 },
];

function computeTargetSize(
  srcWidth: number,
  srcHeight: number,
  maxDimension: number
): { width: number; height: number } {
  if (srcWidth <= maxDimension && srcHeight <= maxDimension) {
    return { width: srcWidth, height: srcHeight };
  }
  const ratio = Math.min(maxDimension / srcWidth, maxDimension / srcHeight);
  return {
    width: Math.max(1, Math.round(srcWidth * ratio)),
    height: Math.max(1, Math.round(srcHeight * ratio)),
  };
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIndex = dataUrl.indexOf(',');
  const base64Length = commaIndex >= 0 ? dataUrl.length - commaIndex - 1 : dataUrl.length;
  const padding = dataUrl.endsWith('==') ? 2 : dataUrl.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64Length * 3) / 4) - padding);
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Không thể đọc file ảnh này. Vui lòng thử ảnh PNG, JPG hoặc WebP khác.'));
    img.src = objectUrl;
  });
}

export async function compressChatImageFile(
  file: File | Blob,
  fileName?: string
): Promise<CompressedChatImage> {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    typeof URL === 'undefined'
  ) {
    throw new Error('Tính năng nén ảnh chỉ hỗ trợ trên trình duyệt.');
  }

  const rawName = (
    fileName ||
    (typeof File !== 'undefined' && file instanceof File ? file.name : '') ||
    'chat-image.jpg'
  ).trim();
  const resolvedName = rawName || 'chat-image.jpg';

  if (!file || file.size <= 0) {
    throw new Error('File ảnh rỗng hoặc không hợp lệ.');
  }

  if (file.size > MAX_CHAT_IMAGE_INPUT_BYTES) {
    throw new Error('Ảnh quá lớn (tối đa 10MB). Vui lòng chọn ảnh nhẹ hơn.');
  }

  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/svg+xml' || mime.includes('svg') || /\.svg$/i.test(resolvedName)) {
    throw new Error('Vì lý do bảo mật, không hỗ trợ gửi ảnh định dạng SVG.');
  }

  if (!mime.startsWith('image/')) {
    throw new Error('Chỉ hỗ trợ gửi file hình ảnh (PNG, JPG, WebP, GIF).');
  }

  const objectUrl = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');

  try {
    const img = await loadImageElement(objectUrl);
    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;

    if (!srcWidth || !srcHeight) {
      throw new Error('Không xác định được kích thước ảnh. Vui lòng chọn ảnh khác.');
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh canvas.');
    }

    let lastRenderedMaxDim = 0;
    let lastWidth = 0;
    let lastHeight = 0;

    for (const attempt of ENCODE_ATTEMPTS) {
      if (attempt.maxDimension !== lastRenderedMaxDim) {
        const target = computeTargetSize(srcWidth, srcHeight, attempt.maxDimension);
        canvas.width = target.width;
        canvas.height = target.height;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, target.width, target.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, target.width, target.height);
        lastRenderedMaxDim = attempt.maxDimension;
        lastWidth = target.width;
        lastHeight = target.height;
      }

      const dataUrl = canvas.toDataURL(attempt.mimeType, attempt.quality);
      const expectedPrefix = `data:${attempt.mimeType}`;
      if (!dataUrl.startsWith(expectedPrefix)) {
        continue;
      }

      if (dataUrl.length <= MAX_OUTPUT_DATA_URL_LENGTH) {
        return {
          dataUrl,
          width: lastWidth,
          height: lastHeight,
          approxBytes: estimateDataUrlBytes(dataUrl),
          fileName: resolvedName,
        };
      }
    }

    throw new Error(
      'Ảnh vẫn quá lớn sau khi nén tự động. Vui lòng cắt nhỏ ảnh hoặc chọn ảnh dung lượng thấp hơn.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
    canvas.width = 0;
    canvas.height = 0;
  }
}
