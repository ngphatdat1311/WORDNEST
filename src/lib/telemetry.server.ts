import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildD1AuthHeaders,
  dbGetAdminOverview,
  getCloudGatewayUrl,
  getD1Config,
  getRequestBearerToken,
  getStorageMode,
  isCloudGatewayMode,
} from './auth-db.server.ts';

export type AiFeatureEndpoint =
  | 'exam-tutor'
  | 'tutor-companion'
  | 'ai-coach'
  | 'lookup'
  | 'translate'
  | 'tutor-stt'
  | 'youtube-transcript';

export interface AiTokenUsageEvent {
  id: string;
  userId: string;
  username: string;
  endpoint: AiFeatureEndpoint;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  createdAt: string;
}

export interface DbSizeSnapshot {
  ts: string;
  totalBytes: number;
  perUserBytes: Record<string, number>;
}

interface TelemetryStoreFile {
  version: number;
  events: AiTokenUsageEvent[];
  dbSnapshots: DbSizeSnapshot[];
}

export interface UserTokenUsageRow {
  userId: string;
  username: string;
  displayName: string;
  role: 'admin' | 'learner';
  requests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  todayTokens: number;
  avgLatencyMs: number;
  lastModel: string | null;
  lastUsedAt: string | null;
  sharePct: number;
}

export interface UserDbSizeRow {
  userId: string;
  username: string;
  displayName: string;
  role: 'admin' | 'learner';
  payloadBytes: number;
  prevBytes: number;
  deltaBytes: number;
  sharePct: number;
  wordsCount: number;
  examsCount: number;
  lessonsCount: number;
  updatedAt: string | null;
}

export interface AdminTelemetrySummary {
  storageMode: 'cloudflare_d1' | 'local_file';
  generatedAt: string;
  tokens: {
    allTime: {
      requests: number;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      avgLatencyMs: number;
    };
    today: {
      requests: number;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
    last7Days: {
      requests: number;
      totalTokens: number;
    };
    byUser: UserTokenUsageRow[];
    byEndpoint: Array<{
      endpoint: AiFeatureEndpoint;
      label: string;
      requests: number;
      totalTokens: number;
      sharePct: number;
    }>;
    recentEvents: AiTokenUsageEvent[];
  };
  database: {
    quotaBytes: number;
    totalBytes: number;
    userProgressBytes: number;
    metadataEstimateBytes: number;
    quotaPct: number;
    growthDeltaBytes: number;
    growthStatus: 'stable' | 'growing' | 'high';
    byUser: UserDbSizeRow[];
    snapshots: Array<{ ts: string; totalBytes: number }>;
  };
}

const MAX_LOCAL_EVENTS = 4000;
const MAX_SNAPSHOTS = 60;
const D1_FREE_QUOTA_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB

const ENDPOINT_LABELS: Record<AiFeatureEndpoint, string> = {
  'exam-tutor': 'Gia sư Luyện Đề AI',
  'tutor-companion': 'Chấm Speaking / Writing & Nghe chép',
  'ai-coach': 'Huấn luyện Từ vựng AI',
  lookup: 'Tra từ điển (IPA & Ví dụ AI)',
  translate: 'Dịch phụ đề Vietsub AI',
  'tutor-stt': 'Nhận diện giọng nói câu hỏi AI',
  'youtube-transcript': 'Nghe & tạo phụ đề YouTube AI',
};

let d1TelemetrySupported: boolean | null = null;
let localTelemetryWriteChain: Promise<void> = Promise.resolve();

async function withLocalTelemetryLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const prev = localTelemetryWriteChain;
  let release!: () => void;
  localTelemetryWriteChain = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

function getTelemetryFilePath(): string {
  const custom = (process.env.WORDNEST_TELEMETRY_DB_PATH || '').trim();
  if (custom) return custom;
  const authPath = (process.env.WORDNEST_AUTH_DB_PATH || '').trim();
  if (authPath) {
    return path.join(path.dirname(authPath), 'wordnest-telemetry.json');
  }
  const baseDir =
    (process.env.WORDNEST_DATA_DIR || '').trim() ||
    (process.env.WORDNEST_USER_DATA_DIR || '').trim() ||
    path.join(process.cwd(), 'data');
  return path.join(baseDir, 'wordnest-telemetry.json');
}

function readLocalStore(): TelemetryStoreFile {
  const filePath = getTelemetryFilePath();
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
      const parsed = JSON.parse(
        fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8')
      ) as Partial<TelemetryStoreFile>;
      return {
        version: 1,
        events: Array.isArray(parsed.events) ? parsed.events : [],
        dbSnapshots: Array.isArray(parsed.dbSnapshots) ? parsed.dbSnapshots : [],
      };
    }
  } catch {
    // Corrupted or unreadable — start clean
  }
  return { version: 1, events: [], dbSnapshots: [] };
}

function writeLocalStore(store: TelemetryStoreFile): void {
  const filePath = getTelemetryFilePath();
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
    try {
      fs.chmodSync(filePath, 0o600);
    } catch {
      // Ignore on non-POSIX platforms
    }
  } catch {
    // Non-fatal telemetry write error
  }
}

export function estimateTokensRough(text: string | undefined): number {
  const clean = String(text || '').trim();
  if (!clean) return 0;
  // Vietnamese + English average ~3.2 chars/token
  return Math.max(1, Math.ceil(clean.length / 3.2));
}

export function extractGeminiUsageMetadata(payload: unknown): {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
} | null {
  if (!payload || typeof payload !== 'object') return null;
  const meta = (payload as { usageMetadata?: Record<string, unknown> }).usageMetadata;
  if (!meta || typeof meta !== 'object') return null;
  const promptTokens = Math.max(0, Number(meta.promptTokenCount) || 0);
  const completionTokens = Math.max(
    0,
    (Number(meta.candidatesTokenCount) || 0) + (Number(meta.thoughtsTokenCount) || 0)
  );
  const totalTokens = Math.max(
    promptTokens + completionTokens,
    Number(meta.totalTokenCount) || 0
  );
  if (totalTokens <= 0) return null;
  return { promptTokens, completionTokens, totalTokens };
}

/**
 * Records a single AI token usage event (fire-and-forget safe; never throws).
 */
export async function recordAiTokenUsage(params: {
  userId: string;
  username: string;
  endpoint: AiFeatureEndpoint;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens?: number;
  latencyMs?: number;
}): Promise<void> {
  const promptTokens = Math.max(0, Math.round(Number(params.promptTokens) || 0));
  const completionTokens = Math.max(0, Math.round(Number(params.completionTokens) || 0));
  const totalTokens = Math.max(
    promptTokens + completionTokens,
    Math.round(Number(params.totalTokens) || 0)
  );
  if (totalTokens <= 0) return;

  const event: AiTokenUsageEvent = {
    id: `tok_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    userId: String(params.userId || 'unknown'),
    username: String(params.username || 'unknown'),
    endpoint: params.endpoint,
    model: String(params.model || 'gemini').slice(0, 64),
    promptTokens,
    completionTokens,
    totalTokens,
    latencyMs: Math.max(0, Math.round(Number(params.latencyMs) || 0)),
    createdAt: new Date().toISOString(),
  };

  // Persist locally immediately for fast local reads & fallback (serialized to prevent concurrent overwrites)
  try {
    await withLocalTelemetryLock(() => {
      const store = readLocalStore();
      store.events.push(event);
      if (store.events.length > MAX_LOCAL_EVENTS) {
        store.events = store.events.slice(-MAX_LOCAL_EVENTS);
      }
      writeLocalStore(store);
    });
  } catch {
    // Non-fatal
  }

  // Also forward to Cloudflare D1 Worker when configured & supported (both direct secret & zero-secret Cloud Gateway)
  const d1 = getD1Config();
  if (d1 && d1TelemetrySupported !== false) {
    try {
      const res = await fetch(`${d1.url}/api/ai-usage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WordNest-Worker-Secret': d1.secret,
        },
        body: JSON.stringify(event),
        signal: AbortSignal.timeout(4000),
      });
      if (res.status === 404) {
        d1TelemetrySupported = false;
      } else if (res.ok) {
        d1TelemetrySupported = true;
      }
    } catch {
      // Non-fatal
    }
  } else if (isCloudGatewayMode() && d1TelemetrySupported !== false) {
    const cloudUrl = getCloudGatewayUrl();
    const token = getRequestBearerToken();
    if (cloudUrl && token) {
      try {
        const res = await fetch(`${cloudUrl}/public/ai/usage`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(event),
          signal: AbortSignal.timeout(4000),
        });
        if (res.status === 404) {
          d1TelemetrySupported = false;
        } else if (res.ok) {
          d1TelemetrySupported = true;
        }
      } catch {
        // Non-fatal
      }
    }
  }
}

async function fetchRemoteD1UsageEvents(): Promise<AiTokenUsageEvent[] | null> {
  const authCfg = buildD1AuthHeaders();
  if (!authCfg || d1TelemetrySupported === false) return null;
  try {
    const res = await fetch(`${authCfg.url}/api/ai-usage?limit=2000`, {
      method: 'GET',
      headers: authCfg.headers,
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 404) {
      d1TelemetrySupported = false;
      return null;
    }
    if (!res.ok) return null;
    d1TelemetrySupported = true;
    const data = (await res.json()) as { events?: AiTokenUsageEvent[] };
    return Array.isArray(data.events) ? data.events : [];
  } catch {
    return null;
  }
}

/**
 * Computes complete Admin Telemetry: Global + Per-Account AI Token usage AND
 * Global + Per-Account Database storage size + growth delta!
 */
export async function getAdminTelemetrySummary(): Promise<AdminTelemetrySummary> {
  const [overview, remoteEvents] = await Promise.all([
    dbGetAdminOverview(),
    fetchRemoteD1UsageEvents(),
  ]);

  const store = readLocalStore();

  // Merge remote D1 events & local events deduplicated by id
  const eventMap = new Map<string, AiTokenUsageEvent>();
  for (const ev of store.events) eventMap.set(ev.id, ev);
  if (remoteEvents) {
    for (const ev of remoteEvents) eventMap.set(ev.id, ev);
  }
  const allEvents = Array.from(eventMap.values()).sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : -1
  );

  // ── 1. Token Usage Aggregations ──
  const now = Date.now();
  const todayIsoPrefix = new Date(now).toISOString().slice(0, 10);
  const sevenDaysAgoMs = now - 7 * 24 * 60 * 60 * 1000;

  let allPrompt = 0;
  let allCompletion = 0;
  let allTotal = 0;
  let allLatencySum = 0;
  let todayReqs = 0;
  let todayPrompt = 0;
  let todayCompletion = 0;
  let todayTotal = 0;
  let weekReqs = 0;
  let weekTotal = 0;

  const userTokenAcc = new Map<
    string,
    {
      requests: number;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      todayTokens: number;
      latencySum: number;
      lastModel: string | null;
      lastUsedAt: string | null;
    }
  >();

  const endpointAcc = new Map<AiFeatureEndpoint, { requests: number; totalTokens: number }>();

  for (const ev of allEvents) {
    allPrompt += ev.promptTokens;
    allCompletion += ev.completionTokens;
    allTotal += ev.totalTokens;
    allLatencySum += ev.latencyMs;

    const isToday = ev.createdAt.startsWith(todayIsoPrefix);
    const evMs = Date.parse(ev.createdAt);
    if (isToday) {
      todayReqs++;
      todayPrompt += ev.promptTokens;
      todayCompletion += ev.completionTokens;
      todayTotal += ev.totalTokens;
    }
    if (Number.isFinite(evMs) && evMs >= sevenDaysAgoMs) {
      weekReqs++;
      weekTotal += ev.totalTokens;
    }

    const uKey = ev.userId || ev.username;
    const cur = userTokenAcc.get(uKey) || {
      requests: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      todayTokens: 0,
      latencySum: 0,
      lastModel: null,
      lastUsedAt: null,
    };
    cur.requests++;
    cur.promptTokens += ev.promptTokens;
    cur.completionTokens += ev.completionTokens;
    cur.totalTokens += ev.totalTokens;
    if (isToday) cur.todayTokens += ev.totalTokens;
    cur.latencySum += ev.latencyMs;
    if (!cur.lastUsedAt || ev.createdAt > cur.lastUsedAt) {
      cur.lastUsedAt = ev.createdAt;
      cur.lastModel = ev.model;
    }
    userTokenAcc.set(uKey, cur);

    const epCur = endpointAcc.get(ev.endpoint) || { requests: 0, totalTokens: 0 };
    epCur.requests++;
    epCur.totalTokens += ev.totalTokens;
    endpointAcc.set(ev.endpoint, epCur);
  }

  const byUserTokens: UserTokenUsageRow[] = overview.users
    .map((u) => {
      const stat = userTokenAcc.get(u.id) || userTokenAcc.get(u.username);
      const total = stat?.totalTokens || 0;
      const reqs = stat?.requests || 0;
      return {
        userId: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        requests: reqs,
        promptTokens: stat?.promptTokens || 0,
        completionTokens: stat?.completionTokens || 0,
        totalTokens: total,
        todayTokens: stat?.todayTokens || 0,
        avgLatencyMs: reqs > 0 ? Math.round((stat?.latencySum || 0) / reqs) : 0,
        lastModel: stat?.lastModel || null,
        lastUsedAt: stat?.lastUsedAt || null,
        sharePct: allTotal > 0 ? Number(((total / allTotal) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.totalTokens - a.totalTokens || b.requests - a.requests);

  const byEndpoint = (Object.keys(ENDPOINT_LABELS) as AiFeatureEndpoint[])
    .map((ep) => {
      const stat = endpointAcc.get(ep) || { requests: 0, totalTokens: 0 };
      return {
        endpoint: ep,
        label: ENDPOINT_LABELS[ep],
        requests: stat.requests,
        totalTokens: stat.totalTokens,
        sharePct: allTotal > 0 ? Number(((stat.totalTokens / allTotal) * 100).toFixed(1)) : 0,
      };
    })
    .filter((x) => x.requests > 0)
    .sort((a, b) => b.totalTokens - a.totalTokens);

  // ── 2. Database Storage Size & Growth Tracking ──
  const perUserCurrentBytes: Record<string, number> = {};
  let userProgressBytes = 0;
  for (const u of overview.users) {
    const b = Math.max(0, Number(u.stats?.payloadBytes) || 0);
    perUserCurrentBytes[u.id] = b;
    userProgressBytes += b;
  }

  // Estimate non-progress metadata overhead (users rows + audit logs + token logs)
  const metadataEstimateBytes =
    overview.users.length * 420 +
    overview.auditLogs.length * 240 +
    allEvents.length * 180;
  const totalBytes = userProgressBytes + metadataEstimateBytes;

  // Compare against earliest snapshot in last 24h (or previous snapshot) to detect growth!
  const prevSnapshots = store.dbSnapshots;
  const lastSnap = prevSnapshots[prevSnapshots.length - 1] || null;
  const baselineSnap =
    prevSnapshots.find((s) => now - Date.parse(s.ts) <= 24 * 60 * 60 * 1000) ||
    prevSnapshots[0] ||
    null;

  const shouldRecordSnapshot =
    !lastSnap ||
    lastSnap.totalBytes !== totalBytes ||
    now - Date.parse(lastSnap.ts) >= 30 * 60 * 1000;

  if (shouldRecordSnapshot) {
    await withLocalTelemetryLock(() => {
      const freshStore = readLocalStore();
      freshStore.dbSnapshots.push({
        ts: new Date(now).toISOString(),
        totalBytes,
        perUserBytes: perUserCurrentBytes,
      });
      if (freshStore.dbSnapshots.length > MAX_SNAPSHOTS) {
        freshStore.dbSnapshots = freshStore.dbSnapshots.slice(-MAX_SNAPSHOTS);
      }
      writeLocalStore(freshStore);
      store.dbSnapshots = freshStore.dbSnapshots;
    });
  }

  const growthDeltaBytes = baselineSnap ? totalBytes - baselineSnap.totalBytes : 0;
  const growthStatus: 'stable' | 'growing' | 'high' =
    growthDeltaBytes > 2 * 1024 * 1024
      ? 'high'
      : growthDeltaBytes > 128 * 1024
        ? 'growing'
        : 'stable';

  const byUserDb: UserDbSizeRow[] = overview.users
    .map((u) => {
      const payloadBytes = perUserCurrentBytes[u.id] || 0;
      const prevBytes = baselineSnap?.perUserBytes?.[u.id] ?? payloadBytes;
      return {
        userId: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        payloadBytes,
        prevBytes,
        deltaBytes: payloadBytes - prevBytes,
        sharePct: totalBytes > 0 ? Number(((payloadBytes / totalBytes) * 100).toFixed(1)) : 0,
        wordsCount: u.stats?.wordsCount || 0,
        examsCount: u.stats?.examsCount || 0,
        lessonsCount: u.stats?.lessonsCount || 0,
        updatedAt: u.stats?.syncedAt || null,
      };
    })
    .sort((a, b) => b.payloadBytes - a.payloadBytes);

  return {
    storageMode: getStorageMode(),
    generatedAt: new Date(now).toISOString(),
    tokens: {
      allTime: {
        requests: allEvents.length,
        promptTokens: allPrompt,
        completionTokens: allCompletion,
        totalTokens: allTotal,
        avgLatencyMs: allEvents.length > 0 ? Math.round(allLatencySum / allEvents.length) : 0,
      },
      today: {
        requests: todayReqs,
        promptTokens: todayPrompt,
        completionTokens: todayCompletion,
        totalTokens: todayTotal,
      },
      last7Days: {
        requests: weekReqs,
        totalTokens: weekTotal,
      },
      byUser: byUserTokens,
      byEndpoint,
      recentEvents: allEvents.slice(0, 20),
    },
    database: {
      quotaBytes: D1_FREE_QUOTA_BYTES,
      totalBytes,
      userProgressBytes,
      metadataEstimateBytes,
      quotaPct: Number(((totalBytes / D1_FREE_QUOTA_BYTES) * 100).toFixed(4)),
      growthDeltaBytes,
      growthStatus,
      byUser: byUserDb,
      snapshots: store.dbSnapshots.slice(-16).map((s) => ({ ts: s.ts, totalBytes: s.totalBytes })),
    },
  };
}
