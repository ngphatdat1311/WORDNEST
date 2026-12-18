export interface TranscriptStreamResult {
  ok: boolean;
  status: number;
  data: Record<string, unknown> | null;
}

const MAX_STREAM_BUFFER_CHARS = 16 * 1024 * 1024; // 16 MB safety cap

/**
 * Consumes `/api/youtube/transcript?...&stream=1` NDJSON progress events in real time,
 * falling back seamlessly to standard JSON if a proxy/server buffers or returns JSON directly.
 */
export async function fetchYoutubeTranscriptWithProgress(
  url: string,
  {
    headers,
    signal,
    onProgress,
  }: {
    headers?: Record<string, string>;
    signal?: AbortSignal;
    onProgress?: (percent: number, stage: string) => void;
  } = {}
): Promise<TranscriptStreamResult> {
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}stream=1`, { headers, signal });
  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  // Standard JSON response (e.g. 400/429 error or non-streaming response)
  if (!res.ok || !contentType.includes('ndjson') || !res.body) {
    const rawText = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status: res.status, data: parsed };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalData: Record<string, unknown> | null = null;
  let finalStatus = res.status;
  let sawTerminalEvent = false;

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const evt = JSON.parse(trimmed) as {
        type?: string;
        percent?: number;
        stage?: string;
        status?: number;
        data?: Record<string, unknown>;
        error?: string;
      };
      if (evt.type === 'progress' && typeof evt.percent === 'number') {
        onProgress?.(evt.percent, evt.stage || '');
      } else if (evt.type === 'done' && evt.data) {
        sawTerminalEvent = true;
        finalStatus = typeof evt.status === 'number' ? evt.status : 200;
        finalData = evt.data;
        onProgress?.(100, 'Hoàn tất!');
      } else if (evt.type === 'error') {
        sawTerminalEvent = true;
        finalStatus = typeof evt.status === 'number' ? evt.status : 500;
        finalData = { error: evt.error || 'Lỗi máy chủ khi xử lý phụ đề.' };
      }
    } catch {
      // Ignore partial/malformed line
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      if (buffer.length > MAX_STREAM_BUFFER_CHARS) {
        await reader.cancel().catch(() => {});
        return {
          ok: false,
          status: 502,
          data: { error: 'Dữ liệu phụ đề trả về quá lớn hoặc bị lỗi định dạng.' },
        };
      }
      let nlIdx = buffer.indexOf('\n');
      while (nlIdx !== -1) {
        const line = buffer.slice(0, nlIdx);
        buffer = buffer.slice(nlIdx + 1);
        processLine(line);
        nlIdx = buffer.indexOf('\n');
      }
    }
    // Flush any remaining multi-byte UTF-8 sequence buffered inside TextDecoder
    buffer += decoder.decode();
    if (buffer.trim()) {
      processLine(buffer);
    }
  } catch (err) {
    await reader.cancel().catch(() => {});
    throw err;
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore if already released
    }
  }

  // If the server terminated mid-stream (e.g. serverless maxDuration kill) without emitting done/error,
  // return HTTP 502 so clients display an accurate error and can auto-retry instead of "HTTP 200"!
  if (!sawTerminalEvent) {
    return {
      ok: false,
      status: 502,
      data: { error: 'Kết nối xử lý phụ đề bị gián đoạn giữa chừng. Vui lòng thử lại!' },
    };
  }

  return {
    ok: finalStatus >= 200 && finalStatus < 300 && Boolean(finalData),
    status: finalStatus,
    data: finalData,
  };
}
