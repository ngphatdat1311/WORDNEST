import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface AsyncJsonCacheStats {
  hits: number;
  misses: number;
  entries: number;
}

interface CachedJsonEntry<T> {
  mtimeMs: number;
  ctimeMs: number;
  size: number;
  ino: number;
  value: T;
}

const perFileLocks = new Map<string, Promise<void>>();
const WINDOWS_RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);

async function renameAtomicWithRetry(tmpPath: string, targetPath: string): Promise<void> {
  const backoffMs = [15, 30, 60, 100, 160, 250];
  let lastErr: unknown;
  for (let attempt = 0; attempt <= backoffMs.length; attempt += 1) {
    try {
      await fs.rename(/*turbopackIgnore: true*/ tmpPath, /*turbopackIgnore: true*/ targetPath);
      return;
    } catch (err) {
      lastErr = err;
      const code = (err as NodeJS.ErrnoException)?.code;
      if (!code || !WINDOWS_RETRYABLE_RENAME_CODES.has(code)) {
        throw err;
      }
      if (attempt < backoffMs.length) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs[attempt]));
      }
    }
  }
  if (process.platform === 'win32') {
    await fs.copyFile(/*turbopackIgnore: true*/ tmpPath, /*turbopackIgnore: true*/ targetPath);
    await fs.unlink(/*turbopackIgnore: true*/ tmpPath).catch(() => {});
    return;
  }
  throw lastErr;
}

/**
 * Serializes async operations targeting the same file path in-process so concurrent
 * read-modify-write mutations or atomic writes never race or corrupt each other.
 */
export async function withPerFileLock<T>(
  filePath: string,
  fn: () => T | Promise<T>
): Promise<T> {
  const key = path.resolve(/*turbopackIgnore: true*/ filePath);
  const prev = perFileLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  perFileLocks.set(key, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (perFileLocks.get(key) === chained) {
      perFileLocks.delete(key);
    }
  }
}

export interface AsyncJsonFileStore<T> {
  read: (
    filePath: string
  ) => Promise<{ exists: true; value: T; fromCache: boolean } | { exists: false }>;
  writeAtomic: (
    filePath: string,
    data: T,
    options?: { pretty?: boolean }
  ) => Promise<void>;
  invalidate: (filePath?: string) => void;
  getStats: () => AsyncJsonCacheStats;
}

/**
 * Creates a non-blocking `fs/promises` JSON store with:
 * - In-memory `mtimeMs`/`ctimeMs`/`size`/`ino` cache (invalidated immediately on disk change or write)
 * - Per-file serialized atomic writes (`${filePath}.${pid}.${rand}.tmp` -> `rename` -> `chmod 0o600`)
 * - Deep clone isolation via `structuredClone` so caller mutations never poison cached entries
 */
export function createAsyncJsonFileStore<T>(maxEntries = 32): AsyncJsonFileStore<T> {
  const cache = new Map<string, CachedJsonEntry<T>>();
  let hits = 0;
  let misses = 0;

  function setCacheEntry(key: string, entry: CachedJsonEntry<T>): void {
    if (cache.size >= maxEntries && !cache.has(key)) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.delete(key);
    cache.set(key, entry);
  }

  return {
    async read(filePath: string) {
      const key = path.resolve(/*turbopackIgnore: true*/ filePath);
      let st;
      try {
        st = await fs.stat(/*turbopackIgnore: true*/ key);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code === 'ENOENT') {
          cache.delete(key);
          return { exists: false };
        }
        throw err;
      }

      const cached = cache.get(key);
      if (
        cached &&
        cached.mtimeMs === st.mtimeMs &&
        cached.ctimeMs === st.ctimeMs &&
        cached.size === st.size &&
        cached.ino === st.ino
      ) {
        hits += 1;
        return { exists: true, value: structuredClone(cached.value), fromCache: true };
      }

      misses += 1;
      const raw = await fs.readFile(/*turbopackIgnore: true*/ key, 'utf8');
      let parsed: T;
      try {
        parsed = JSON.parse(raw) as T;
      } catch (parseErr) {
        cache.delete(key);
        throw parseErr;
      }

      // Re-stat if file changed during read; best-effort use initial stat
      setCacheEntry(key, {
        mtimeMs: st.mtimeMs,
        ctimeMs: st.ctimeMs,
        size: st.size,
        ino: st.ino,
        value: structuredClone(parsed),
      });
      return { exists: true, value: parsed, fromCache: false };
    },

    async writeAtomic(filePath: string, data: T, options?: { pretty?: boolean }): Promise<void> {
      const key = path.resolve(/*turbopackIgnore: true*/ filePath);
      await withPerFileLock(`write::${key}`, async () => {
        cache.delete(key);
        const dir = path.dirname(key);
        await fs.mkdir(/*turbopackIgnore: true*/ dir, { recursive: true, mode: 0o700 });
        const tmpPath = `${key}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
        const payload = options?.pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
        try {
          await fs.writeFile(/*turbopackIgnore: true*/ tmpPath, payload, {
            encoding: 'utf8',
            mode: 0o600,
          });
          await renameAtomicWithRetry(tmpPath, key);
        } catch (err) {
          await fs.unlink(/*turbopackIgnore: true*/ tmpPath).catch(() => {});
          throw err;
        }
        try {
          await fs.chmod(/*turbopackIgnore: true*/ key, 0o600);
        } catch {
          // Ignore chmod errors on non-POSIX filesystems (e.g. Windows)
        }
        try {
          const st = await fs.stat(/*turbopackIgnore: true*/ key);
          setCacheEntry(key, {
            mtimeMs: st.mtimeMs,
            ctimeMs: st.ctimeMs,
            size: st.size,
            ino: st.ino,
            value: structuredClone(data),
          });
        } catch {
          cache.delete(key);
        }
      });
    },

    invalidate(filePath?: string): void {
      if (!filePath) {
        cache.clear();
        return;
      }
      cache.delete(path.resolve(/*turbopackIgnore: true*/ filePath));
    },

    getStats(): AsyncJsonCacheStats {
      return { hits, misses, entries: cache.size };
    },
  };
}
