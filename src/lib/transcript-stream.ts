export interface TranscriptStreamResult {
  ok: boolean;
  status: number;
  data: Record<string, unknown> | null;
}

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
        finalStatus = typeof evt.status === 'number' ? evt.status : 200;
        finalData = evt.data;
        onProgress?.(100, 'Hoàn tất!');
      } else if (evt.type === 'error') {
        finalStatus = typeof evt.status === 'number' ? evt.status : 500;
        finalData = { error: evt.error || 'Lỗi máy chủ khi xử lý phụ đề.' };
      }
    } catch {
      // Ignore partial/malformed line
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nlIdx = buffer.indexOf('\n');
    while (nlIdx !== -1) {
      const line = buffer.slice(0, nlIdx);
      buffer = buffer.slice(nlIdx + 1);
      processLine(line);
      nlIdx = buffer.indexOf('\n');
    }
  }
  if (buffer.trim()) {
    processLine(buffer);
  }

  return {
    ok: finalStatus >= 200 && finalStatus < 300 && Boolean(finalData),
    status: finalStatus,
    data: finalData,
  };
}
