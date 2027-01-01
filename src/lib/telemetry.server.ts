import crypto from 'node:crypto';
import path from 'node:path';
import {
  createAsyncJsonFileStore,
  withPerFileLock,
  type AsyncJsonCacheStats,
} from './async-json-store.server.ts';
import {
  buildD1AuthHeaders,
  dbGetAdminOverview,
  getCloudGatewayUrl,
  getD1Config,
  getRequestBearerToken,
  getStorageMode,
  isCloudGatewayMode,
} from './auth-db.server.ts';
import { getSharedGeminiKeySummary } from './gemini-key-pool.server.ts';

export type QuotaStatus = 'ok' | 'warning' | 'exceeded';

export type AiModelPricingGroup = 'flash-lite' | 'flash' | 'tts';

export interface AiModelUnitPrice {
  inputUsdPer1M: number;
  outputUsdPer1M: number;
}

export interface AiModelPricingTable {
  usdToVndRate: number;
  groups: Record<AiModelPricingGroup, AiModelUnitPrice>;
  isReferenceEstimate: true;
}

/**
 * Đơn giá tham khảo ước tính (USD / 1 triệu token) cho mục đích theo dõi FinOps nội bộ.
 * Có thể điều chỉnh linh hoạt qua biến môi trường:
 * - WORDNEST_USD_TO_VND_RATE
 * - WORDNEST_PRICE_FLASH_LITE_INPUT_USD_PER_1M / WORDNEST_PRICE_FLASH_LITE_OUTPUT_USD_PER_1M
 * - WORDNEST_PRICE_FLASH_INPUT_USD_PER_1M / WORDNEST_PRICE_FLASH_OUTPUT_USD_PER_1M
 * - WORDNEST_PRICE_TTS_INPUT_USD_PER_1M / WORDNEST_PRICE_TTS_OUTPUT_USD_PER_1M
 */
export const DEFAULT_AI_MODEL_PRICING_USD_PER_1M: Record<AiModelPricingGroup, AiModelUnitPrice> = {
  'flash-lite': { inputUsdPer1M: 0.1, outputUsdPer1M: 0.4 },
  flash: { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
  tts: { inputUsdPer1M: 0.5, outputUsdPer1M: 10.0 },
};

export const DEFAULT_USD_TO_VND_RATE = 25_500;

/**
 * FinOps soft-warning threshold (VND/month) for heavy Pro users.
 * Strictly notify-only — NEVER blocks or degrades learners.
 */
export const HEAVY_USER_MONTHLY_COST_WARN_VND = 35_000;

export interface AiQuotaConfig {
  /** System-wide daily token soft target (notify-only, NEVER blocks). Default: 1,000,000 */
  dailyTokenLimit: number;
  /** System-wide daily request soft target (0 = auto: max(1, enabledKeys) * 1500). Default: 0 */
  dailyRequestLimit: number;
  /** Per-account daily token soft target (notify-only, NEVER blocks). Default: 250,000 */
  perUserDailyTokenLimit: number;
  /** Per-account daily request soft target (notify-only, NEVER blocks). Default: 150 */
  perUserDailyRequestLimit: number;
  /** Warning threshold percentage (50–95%). Default: 80 */
  warnThresholdPct: number;
  /** Strictly false by design: monitor & alert only, NEVER auto-block learners */
  enforceBlocking: false;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_AI_QUOTA_CONFIG: AiQuotaConfig = {
  dailyTokenLimit: 1_000_000,
  dailyRequestLimit: 0, // Auto = max(1, enabledKeys) * 1500 RPD
  perUserDailyTokenLimit: 250_000,
  perUserDailyRequestLimit: 150,
  warnThresholdPct: 80,
  enforceBlocking: false,
};

export interface AiQuotaAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  scope: 'system' | 'user' | 'key';
  title: string;
  detail: string;
}

export interface DailyTokenHistoryPoint {
  dateKey: string;
  label: string;
  tokens: number;
  requests: number;
  pctOfLimit: number;
}

export type AiFeatureEndpoint =
  | 'exam-tutor'
  | 'tutor-tts'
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
  quotaConfig?: AiQuotaConfig;
}

export interface UserTokenUsageRow {
  userId: string;
  username: string;
  displayName: string;
  role: 'admin' | 'teacher' | 'club_leader' | 'learner';
  requests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  todayTokens: number;
  todayRequests: number;
  todayTokenLimit: number;
  todayTokenPct: number;
  todayTokenRemaining: number;
  todayRequestLimit: number;
  todayRequestPct: number;
  todayQuotaStatus: QuotaStatus;
  avgLatencyMs: number;
  lastModel: string | null;
  lastUsedAt: string | null;
  sharePct: number;
  estimatedCostUsd: number;
  estimatedCostVnd: number;
  heavyCostAlert: boolean;
}

export interface UserDbSizeRow {
  userId: string;
  username: string;
  displayName: string;
  role: 'admin' | 'teacher' | 'club_leader' | 'learner';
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
      estimatedCostUsd: number;
      estimatedCostVnd: number;
    };
    today: {
      requests: number;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCostUsd: number;
      estimatedCostVnd: number;
    };
    last7Days: {
      requests: number;
      totalTokens: number;
      estimatedCostUsd: number;
      estimatedCostVnd: number;
    };
    last30Days: {
      requests: number;
      totalTokens: number;
      estimatedCostUsd: number;
      estimatedCostVnd: number;
    };
    byUser: UserTokenUsageRow[];
    byEndpoint: Array<{
      endpoint: AiFeatureEndpoint;
      label: string;
      requests: number;
      totalTokens: number;
      sharePct: number;
      estimatedCostUsd: number;
      estimatedCostVnd: number;
    }>;
    recentEvents: AiTokenUsageEvent[];
  };
  dailyQuota: {
    dateKey: string;
    timezoneLabel: string;
    resetsAt: string;
    secondsUntilReset: number;
    config: AiQuotaConfig;
    enabledKeysCount: number;
    rateLimitedKeysCount: number;
    system: {
      tokensUsed: number;
      tokensLimit: number;
      tokensRemaining: number;
      tokensPct: number;
      tokensStatus: QuotaStatus;
      requestsUsed: number;
      requestsLimit: number;
      requestsLimitIsAuto: boolean;
      requestsRemaining: number;
      requestsPct: number;
      requestsStatus: QuotaStatus;
    };
    alerts: AiQuotaAlert[];
    dailyHistory7d: DailyTokenHistoryPoint[];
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
const DEFAULT_RPD_PER_GEMINI_KEY = 1500;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000; // GMT+7 (Vietnam)
const QUOTA_SETTING_KEY = 'ai_daily_quota_v1';

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function parseEnvPositiveNumber(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function getAiModelPricingTable(
  env: Record<string, string | undefined> = process.env
): AiModelPricingTable {
  return {
    usdToVndRate: parseEnvPositiveNumber(env.WORDNEST_USD_TO_VND_RATE, DEFAULT_USD_TO_VND_RATE),
    groups: {
      'flash-lite': {
        inputUsdPer1M: parseEnvPositiveNumber(
          env.WORDNEST_PRICE_FLASH_LITE_INPUT_USD_PER_1M,
          DEFAULT_AI_MODEL_PRICING_USD_PER_1M['flash-lite'].inputUsdPer1M
        ),
        outputUsdPer1M: parseEnvPositiveNumber(
          env.WORDNEST_PRICE_FLASH_LITE_OUTPUT_USD_PER_1M,
          DEFAULT_AI_MODEL_PRICING_USD_PER_1M['flash-lite'].outputUsdPer1M
        ),
      },
      flash: {
        inputUsdPer1M: parseEnvPositiveNumber(
          env.WORDNEST_PRICE_FLASH_INPUT_USD_PER_1M,
          DEFAULT_AI_MODEL_PRICING_USD_PER_1M.flash.inputUsdPer1M
        ),
        outputUsdPer1M: parseEnvPositiveNumber(
          env.WORDNEST_PRICE_FLASH_OUTPUT_USD_PER_1M,
          DEFAULT_AI_MODEL_PRICING_USD_PER_1M.flash.outputUsdPer1M
        ),
      },
      tts: {
        inputUsdPer1M: parseEnvPositiveNumber(
          env.WORDNEST_PRICE_TTS_INPUT_USD_PER_1M,
          DEFAULT_AI_MODEL_PRICING_USD_PER_1M.tts.inputUsdPer1M
        ),
        outputUsdPer1M: parseEnvPositiveNumber(
          env.WORDNEST_PRICE_TTS_OUTPUT_USD_PER_1M,
          DEFAULT_AI_MODEL_PRICING_USD_PER_1M.tts.outputUsdPer1M
        ),
      },
    },
    isReferenceEstimate: true,
  };
}

export function classifyAiModelPricingGroup(
  model: string,
  endpoint?: AiFeatureEndpoint
): AiModelPricingGroup {
  const m = String(model || '').toLowerCase();
  if (endpoint === 'tutor-tts' || m.includes('tts') || m.includes('aoede')) {
    return 'tts';
  }
  if (m.includes('lite')) {
    return 'flash-lite';
  }
  return 'flash';
}

export function roundEstimatedUsd(usd: number): number {
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Number(usd.toFixed(6));
}

export function roundEstimatedVnd(vnd: number): number {
  if (!Number.isFinite(vnd) || vnd <= 0) return 0;
  return Math.round(vnd);
}

export function estimateAiEventCost(
  params: {
    model: string;
    endpoint?: AiFeatureEndpoint;
    promptTokens: number;
    completionTokens: number;
    totalTokens?: number;
  },
  pricingTable: AiModelPricingTable = getAiModelPricingTable()
): { pricingGroup: AiModelPricingGroup; costUsd: number; costVnd: number } {
  const pricingGroup = classifyAiModelPricingGroup(params.model, params.endpoint);
  const unit = pricingTable.groups[pricingGroup];
  const promptToks = Math.max(0, Number(params.promptTokens) || 0);
  const completionToks = Math.max(0, Number(params.completionTokens) || 0);
  const fallbackTotal =
    promptToks === 0 && completionToks === 0 ? Math.max(0, Number(params.totalTokens) || 0) : 0;

  const costUsd =
    ((promptToks + fallbackTotal) / 1_000_000) * unit.inputUsdPer1M +
    (completionToks / 1_000_000) * unit.outputUsdPer1M;
  const costVnd = costUsd * pricingTable.usdToVndRate;
  return { pricingGroup, costUsd, costVnd };
}

export function sanitizeAiQuotaConfig(raw: unknown, prev?: Partial<AiQuotaConfig>): AiQuotaConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const base: AiQuotaConfig = {
    ...DEFAULT_AI_QUOTA_CONFIG,
    ...(prev || {}),
    enforceBlocking: false,
  };
  return {
    dailyTokenLimit: clampInt(obj.dailyTokenLimit, base.dailyTokenLimit, 10_000, 100_000_000),
    dailyRequestLimit: clampInt(obj.dailyRequestLimit, base.dailyRequestLimit, 0, 500_000),
    perUserDailyTokenLimit: clampInt(
      obj.perUserDailyTokenLimit,
      base.perUserDailyTokenLimit,
      5_000,
      50_000_000
    ),
    perUserDailyRequestLimit: clampInt(
      obj.perUserDailyRequestLimit,
      base.perUserDailyRequestLimit,
      5,
      100_000
    ),
    warnThresholdPct: clampInt(obj.warnThresholdPct, base.warnThresholdPct, 50, 95),
    enforceBlocking: false,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : base.updatedBy,
  };
}

function getVietnamDateKey(ms: number): string {
  return new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 10);
}

function formatDayMonthLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

function getNextVietnamMidnightMs(nowMs: number): number {
  const vnShifted = nowMs + VN_OFFSET_MS;
  const dayStartShifted = Math.floor(vnShifted / 86_400_000) * 86_400_000;
  return dayStartShifted + 86_400_000 - VN_OFFSET_MS;
}

function classifyQuotaStatus(pct: number, warnThresholdPct: number): QuotaStatus {
  if (pct >= 100) return 'exceeded';
  if (pct >= warnThresholdPct) return 'warning';
  return 'ok';
}

const ENDPOINT_LABELS: Record<AiFeatureEndpoint, string> = {
  'exam-tutor': 'Gia sư Cô My (Phòng thi)',
  'tutor-tts': 'Giọng giảng Cô My (Aoede TTS)',
  'tutor-companion': 'Chấm Speaking / Writing & Nghe chép',
  'ai-coach': 'Huấn luyện Từ vựng AI',
  lookup: 'Tra từ điển (IPA & Ví dụ AI)',
  translate: 'Dịch phụ đề Vietsub AI',
  'tutor-stt': 'Nhận diện giọng nói câu hỏi AI',
  'youtube-transcript': 'Nghe & tạo phụ đề YouTube AI',
};

let d1TelemetrySupported: boolean | null = null;
const localTelemetryJsonStore = createAsyncJsonFileStore<Partial<TelemetryStoreFile>>(16);

export function invalidateLocalTelemetryCache(filePath?: string): void {
  localTelemetryJsonStore.invalidate(filePath);
}

export function getLocalTelemetryCacheStats(): AsyncJsonCacheStats {
  return localTelemetryJsonStore.getStats();
}

async function withLocalTelemetryLock<T>(fn: () => T | Promise<T>): Promise<T> {
  return withPerFileLock(getTelemetryFilePath(), fn);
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

async function readLocalStore(): Promise<TelemetryStoreFile> {
  const filePath = getTelemetryFilePath();
  try {
    const res = await localTelemetryJsonStore.read(filePath);
    if (res.exists) {
      const parsed = res.value;
      return {
        version: 1,
        events: Array.isArray(parsed.events) ? parsed.events : [],
        dbSnapshots: Array.isArray(parsed.dbSnapshots) ? parsed.dbSnapshots : [],
        quotaConfig: parsed.quotaConfig ? sanitizeAiQuotaConfig(parsed.quotaConfig) : undefined,
      };
    }
  } catch {
    // Corrupted or unreadable — start clean
  }
  return { version: 1, events: [], dbSnapshots: [] };
}

async function writeLocalStore(store: TelemetryStoreFile): Promise<void> {
  const filePath = getTelemetryFilePath();
  try {
    await localTelemetryJsonStore.writeAtomic(filePath, store);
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

  // Persist locally ONLY in local_file mode — in cloudflare_d1 / Vercel serverless mode,
  // skip useless local disk reads/rewrites (and EROFS errors) on every AI turn.
  const d1 = getD1Config();
  if (!d1 && !getCloudGatewayUrl()) {
    try {
      await withLocalTelemetryLock(async () => {
        const store = await readLocalStore();
        store.events.push(event);
        if (store.events.length > MAX_LOCAL_EVENTS) {
          store.events = store.events.slice(-MAX_LOCAL_EVENTS);
        }
        await writeLocalStore(store);
      });
    } catch {
      // Non-fatal
    }
  }

  // Also forward to Cloudflare D1 Worker when configured & supported (both direct secret & zero-secret Cloud Gateway)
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

async function fetchRemoteD1QuotaConfig(): Promise<AiQuotaConfig | null> {
  const authCfg = buildD1AuthHeaders();
  if (!authCfg) return null;
  try {
    const res = await fetch(`${authCfg.url}/api/admin/settings/${encodeURIComponent(QUOTA_SETTING_KEY)}`, {
      method: 'GET',
      headers: authCfg.headers,
      signal: AbortSignal.timeout(4000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { value?: unknown };
    if (!data.value || typeof data.value !== 'object') return null;
    return sanitizeAiQuotaConfig(data.value);
  } catch {
    return null;
  }
}

export async function getAiQuotaConfig(): Promise<AiQuotaConfig> {
  const remote = await fetchRemoteD1QuotaConfig();
  if (remote) return remote;
  const local = (await readLocalStore()).quotaConfig;
  return local ? sanitizeAiQuotaConfig(local) : { ...DEFAULT_AI_QUOTA_CONFIG };
}

export async function saveAiQuotaConfig(
  patch: Partial<AiQuotaConfig>,
  actor: string
): Promise<AiQuotaConfig> {
  const current = await getAiQuotaConfig();
  const next = sanitizeAiQuotaConfig(
    {
      ...current,
      ...patch,
      enforceBlocking: false,
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
    },
    current
  );

  // Persist locally first
  await withLocalTelemetryLock(async () => {
    const store = await readLocalStore();
    store.quotaConfig = next;
    await writeLocalStore(store);
  });

  // Also persist to Cloudflare D1 if connected — never silently swallow D1 write failures
  const authCfg = buildD1AuthHeaders();
  if (authCfg) {
    const res = await fetch(`${authCfg.url}/api/admin/settings/${encodeURIComponent(QUOTA_SETTING_KEY)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...authCfg.headers,
      },
      body: JSON.stringify({ value: next }),
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Không thể lưu cấu hình hạn mức AI lên Cloudflare D1 (HTTP ${res.status}).`);
    }
  }

  return next;
}

/**
 * Computes complete Admin Telemetry: Global + Per-Account AI Token usage,
 * Daily Quota Tracking (Notify-Only, NEVER Blocks), 7-Day History, AND
 * Global + Per-Account Database storage size + growth delta!
 */
export async function getAdminTelemetrySummary(): Promise<AdminTelemetrySummary> {
  const [overview, remoteEvents, quotaConfig, keySummary] = await Promise.all([
    dbGetAdminOverview(),
    fetchRemoteD1UsageEvents(),
    getAiQuotaConfig(),
    getSharedGeminiKeySummary().catch(() => ({
      total: 0,
      enabled: 0,
      healthy: 0,
      source: 'env' as const,
      keys: [],
    })),
  ]);

  const store = await readLocalStore();

  // Merge remote D1 events & local events deduplicated by id
  const eventMap = new Map<string, AiTokenUsageEvent>();
  for (const ev of store.events) eventMap.set(ev.id, ev);
  if (remoteEvents) {
    for (const ev of remoteEvents) eventMap.set(ev.id, ev);
  }
  const allEvents = Array.from(eventMap.values()).sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : -1
  );

  // ── 1. Token Usage & Daily Quota Aggregations (GMT+7 Vietnam day boundary) ──
  const now = Date.now();
  const todayDateKey = getVietnamDateKey(now);
  const nextResetMs = getNextVietnamMidnightMs(now);
  const secondsUntilReset = Math.max(0, Math.round((nextResetMs - now) / 1000));
  const sevenDaysAgoMs = now - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgoMs = now - 30 * 24 * 60 * 60 * 1000;

  // Build 7-day calendar buckets (oldest -> today)
  const dayBuckets = new Map<string, { tokens: number; requests: number }>();
  const orderedDayKeys: string[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const k = getVietnamDateKey(now - offset * 86_400_000);
    orderedDayKeys.push(k);
    dayBuckets.set(k, { tokens: 0, requests: 0 });
  }

  const pricingTable = getAiModelPricingTable();
  let allPrompt = 0;
  let allCompletion = 0;
  let allTotal = 0;
  let allLatencySum = 0;
  let allCostUsd = 0;
  let allCostVnd = 0;
  let todayReqs = 0;
  let todayPrompt = 0;
  let todayCompletion = 0;
  let todayTotal = 0;
  let todayCostUsd = 0;
  let todayCostVnd = 0;
  let weekReqs = 0;
  let weekTotal = 0;
  let weekCostUsd = 0;
  let weekCostVnd = 0;
  let monthReqs = 0;
  let monthTotal = 0;
  let monthCostUsd = 0;
  let monthCostVnd = 0;

  const userTokenAcc = new Map<
    string,
    {
      requests: number;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      todayTokens: number;
      todayRequests: number;
      latencySum: number;
      costUsd: number;
      costVnd: number;
      lastModel: string | null;
      lastUsedAt: string | null;
    }
  >();

  const endpointAcc = new Map<
    AiFeatureEndpoint,
    { requests: number; totalTokens: number; costUsd: number; costVnd: number }
  >();

  for (const ev of allEvents) {
    const evCost = estimateAiEventCost(ev, pricingTable);
    allPrompt += ev.promptTokens;
    allCompletion += ev.completionTokens;
    allTotal += ev.totalTokens;
    allLatencySum += ev.latencyMs;
    allCostUsd += evCost.costUsd;
    allCostVnd += evCost.costVnd;

    const evMs = Date.parse(ev.createdAt);
    const evDateKey = Number.isFinite(evMs) ? getVietnamDateKey(evMs) : ev.createdAt.slice(0, 10);
    const isToday = evDateKey === todayDateKey;

    if (isToday) {
      todayReqs++;
      todayPrompt += ev.promptTokens;
      todayCompletion += ev.completionTokens;
      todayTotal += ev.totalTokens;
      todayCostUsd += evCost.costUsd;
      todayCostVnd += evCost.costVnd;
    }
    if (Number.isFinite(evMs) && evMs >= sevenDaysAgoMs) {
      weekReqs++;
      weekTotal += ev.totalTokens;
      weekCostUsd += evCost.costUsd;
      weekCostVnd += evCost.costVnd;
    }
    if (Number.isFinite(evMs) && evMs >= thirtyDaysAgoMs) {
      monthReqs++;
      monthTotal += ev.totalTokens;
      monthCostUsd += evCost.costUsd;
      monthCostVnd += evCost.costVnd;
    }
    const dayBucket = dayBuckets.get(evDateKey);
    if (dayBucket) {
      dayBucket.tokens += ev.totalTokens;
      dayBucket.requests += 1;
    }

    const uKey = ev.userId || ev.username;
    const cur = userTokenAcc.get(uKey) || {
      requests: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      todayTokens: 0,
      todayRequests: 0,
      latencySum: 0,
      costUsd: 0,
      costVnd: 0,
      lastModel: null,
      lastUsedAt: null,
    };
    cur.requests++;
    cur.promptTokens += ev.promptTokens;
    cur.completionTokens += ev.completionTokens;
    cur.totalTokens += ev.totalTokens;
    cur.costUsd += evCost.costUsd;
    cur.costVnd += evCost.costVnd;
    if (isToday) {
      cur.todayTokens += ev.totalTokens;
      cur.todayRequests += 1;
    }
    cur.latencySum += ev.latencyMs;
    if (!cur.lastUsedAt || ev.createdAt > cur.lastUsedAt) {
      cur.lastUsedAt = ev.createdAt;
      cur.lastModel = ev.model;
    }
    userTokenAcc.set(uKey, cur);

    const epCur = endpointAcc.get(ev.endpoint) || {
      requests: 0,
      totalTokens: 0,
      costUsd: 0,
      costVnd: 0,
    };
    epCur.requests++;
    epCur.totalTokens += ev.totalTokens;
    epCur.costUsd += evCost.costUsd;
    epCur.costVnd += evCost.costVnd;
    endpointAcc.set(ev.endpoint, epCur);
  }

  const byUserTokens: UserTokenUsageRow[] = overview.users
    .map((u) => {
      const stat = userTokenAcc.get(u.id) || userTokenAcc.get(u.username);
      const total = stat?.totalTokens || 0;
      const reqs = stat?.requests || 0;
      const uTodayTokens = stat?.todayTokens || 0;
      const uTodayReqs = stat?.todayRequests || 0;
      const uTokenLimit = quotaConfig.perUserDailyTokenLimit;
      const uReqLimit = quotaConfig.perUserDailyRequestLimit;
      const uTokenPct = uTokenLimit > 0 ? Number(((uTodayTokens / uTokenLimit) * 100).toFixed(1)) : 0;
      const uReqPct = uReqLimit > 0 ? Number(((uTodayReqs / uReqLimit) * 100).toFixed(1)) : 0;
      const worstPct = Math.max(uTokenPct, uReqPct);

      const estimatedCostVnd = roundEstimatedVnd(stat?.costVnd || 0);

      return {
        userId: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        requests: reqs,
        promptTokens: stat?.promptTokens || 0,
        completionTokens: stat?.completionTokens || 0,
        totalTokens: total,
        todayTokens: uTodayTokens,
        todayRequests: uTodayReqs,
        todayTokenLimit: uTokenLimit,
        todayTokenPct: uTokenPct,
        todayTokenRemaining: Math.max(0, uTokenLimit - uTodayTokens),
        todayRequestLimit: uReqLimit,
        todayRequestPct: uReqPct,
        todayQuotaStatus: classifyQuotaStatus(worstPct, quotaConfig.warnThresholdPct),
        avgLatencyMs: reqs > 0 ? Math.round((stat?.latencySum || 0) / reqs) : 0,
        lastModel: stat?.lastModel || null,
        lastUsedAt: stat?.lastUsedAt || null,
        sharePct: allTotal > 0 ? Number(((total / allTotal) * 100).toFixed(1)) : 0,
        estimatedCostUsd: roundEstimatedUsd(stat?.costUsd || 0),
        estimatedCostVnd,
        heavyCostAlert: estimatedCostVnd >= HEAVY_USER_MONTHLY_COST_WARN_VND,
      };
    })
    .sort((a, b) => b.todayTokens - a.todayTokens || b.totalTokens - a.totalTokens || b.requests - a.requests);

  // ── Daily Quota System Rollup & Notify-Only Alerts (NEVER blocks) ──
  const enabledKeysCount = keySummary.enabled;
  const rateLimitedKeysCount = keySummary.keys.filter(
    (k) => k.enabled && k.lastStatus === 'rate_limited'
  ).length;
  const requestsLimitIsAuto = quotaConfig.dailyRequestLimit === 0;
  const effectiveRequestsLimit = requestsLimitIsAuto
    ? Math.max(1, enabledKeysCount) * DEFAULT_RPD_PER_GEMINI_KEY
    : quotaConfig.dailyRequestLimit;
  const sysTokenPct =
    quotaConfig.dailyTokenLimit > 0
      ? Number(((todayTotal / quotaConfig.dailyTokenLimit) * 100).toFixed(1))
      : 0;
  const sysReqPct =
    effectiveRequestsLimit > 0
      ? Number(((todayReqs / effectiveRequestsLimit) * 100).toFixed(1))
      : 0;
  const sysTokenStatus = classifyQuotaStatus(sysTokenPct, quotaConfig.warnThresholdPct);
  const sysReqStatus = classifyQuotaStatus(sysReqPct, quotaConfig.warnThresholdPct);

  const alerts: AiQuotaAlert[] = [];
  if (sysTokenStatus === 'exceeded') {
    alerts.push({
      id: 'sys-token-exceeded',
      severity: 'critical',
      scope: 'system',
      title: `Hệ thống đã vượt mức Token mục tiêu hôm nay (${sysTokenPct}%)`,
      detail: `Đã dùng ${todayTotal.toLocaleString('vi-VN')} / ${quotaConfig.dailyTokenLimit.toLocaleString('vi-VN')} token hôm nay. Hệ thống chỉ thông báo, KHÔNG chặn học viên.`,
    });
  } else if (sysTokenStatus === 'warning') {
    alerts.push({
      id: 'sys-token-warning',
      severity: 'warning',
      scope: 'system',
      title: `Token toàn hệ thống đã chạm ${sysTokenPct}% mức ngày`,
      detail: `Đã dùng ${todayTotal.toLocaleString('vi-VN')} / ${quotaConfig.dailyTokenLimit.toLocaleString('vi-VN')} token (còn ${Math.max(0, quotaConfig.dailyTokenLimit - todayTotal).toLocaleString('vi-VN')} token trước ngưỡng mục tiêu).`,
    });
  }

  if (sysReqStatus === 'exceeded') {
    alerts.push({
      id: 'sys-req-exceeded',
      severity: 'critical',
      scope: 'system',
      title: `Số lượt gọi AI hôm nay đã vượt mức mục tiêu (${sysReqPct}%)`,
      detail: `Đã thực hiện ${todayReqs.toLocaleString('vi-VN')} / ${effectiveRequestsLimit.toLocaleString('vi-VN')} lượt hôm nay. Nên bổ sung thêm Gemini Key nếu gặp 429.`,
    });
  } else if (sysReqStatus === 'warning') {
    alerts.push({
      id: 'sys-req-warning',
      severity: 'warning',
      scope: 'system',
      title: `Lượt gọi AI hôm nay đã đạt ${sysReqPct}% hạn mức ước tính`,
      detail: `Đã gọi ${todayReqs.toLocaleString('vi-VN')} / ${effectiveRequestsLimit.toLocaleString('vi-VN')} lượt (còn ~${Math.max(0, effectiveRequestsLimit - todayReqs).toLocaleString('vi-VN')} lượt).`,
    });
  }

  if (rateLimitedKeysCount > 0) {
    alerts.push({
      id: 'key-rate-limited',
      severity: rateLimitedKeysCount >= Math.max(1, enabledKeysCount) ? 'critical' : 'warning',
      scope: 'key',
      title: `${rateLimitedKeysCount}/${Math.max(1, enabledKeysCount)} Gemini Key đang báo chạm trần Google (429)`,
      detail:
        'Hệ thống tự động xoay sang key dự phòng. Vào mục "Cụm Gemini API Keys" để kiểm tra hoặc thêm key mới.',
    });
  }

  for (const row of byUserTokens) {
    if (row.todayQuotaStatus === 'exceeded') {
      alerts.push({
        id: `user-exceeded-${row.userId}`,
        severity: 'warning',
        scope: 'user',
        title: `@${row.username} đã vượt mức AI tham chiếu hôm nay`,
        detail: `Hôm nay: ${row.todayTokens.toLocaleString('vi-VN')} / ${row.todayTokenLimit.toLocaleString('vi-VN')} token (${row.todayTokenPct}%) · ${row.todayRequests}/${row.todayRequestLimit} lượt. Chỉ cảnh báo — không chặn học viên.`,
      });
    } else if (row.todayQuotaStatus === 'warning') {
      alerts.push({
        id: `user-warn-${row.userId}`,
        severity: 'info',
        scope: 'user',
        title: `@${row.username} sắp chạm mức AI tham chiếu hôm nay (${Math.max(row.todayTokenPct, row.todayRequestPct)}%)`,
        detail: `Hôm nay: ${row.todayTokens.toLocaleString('vi-VN')} / ${row.todayTokenLimit.toLocaleString('vi-VN')} token · ${row.todayRequests}/${row.todayRequestLimit} lượt.`,
      });
    }
  }

  const dailyHistory7d: DailyTokenHistoryPoint[] = orderedDayKeys.map((dateKey) => {
    const b = dayBuckets.get(dateKey) || { tokens: 0, requests: 0 };
    return {
      dateKey,
      label: formatDayMonthLabel(dateKey),
      tokens: b.tokens,
      requests: b.requests,
      pctOfLimit:
        quotaConfig.dailyTokenLimit > 0
          ? Number(((b.tokens / quotaConfig.dailyTokenLimit) * 100).toFixed(1))
          : 0,
    };
  });

  const byEndpoint = (Object.keys(ENDPOINT_LABELS) as AiFeatureEndpoint[])
    .map((ep) => {
      const stat = endpointAcc.get(ep) || {
        requests: 0,
        totalTokens: 0,
        costUsd: 0,
        costVnd: 0,
      };
      return {
        endpoint: ep,
        label: ENDPOINT_LABELS[ep],
        requests: stat.requests,
        totalTokens: stat.totalTokens,
        sharePct: allTotal > 0 ? Number(((stat.totalTokens / allTotal) * 100).toFixed(1)) : 0,
        estimatedCostUsd: roundEstimatedUsd(stat.costUsd),
        estimatedCostVnd: roundEstimatedVnd(stat.costVnd),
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
    await withLocalTelemetryLock(async () => {
      const freshStore = await readLocalStore();
      freshStore.dbSnapshots.push({
        ts: new Date(now).toISOString(),
        totalBytes,
        perUserBytes: perUserCurrentBytes,
      });
      if (freshStore.dbSnapshots.length > MAX_SNAPSHOTS) {
        freshStore.dbSnapshots = freshStore.dbSnapshots.slice(-MAX_SNAPSHOTS);
      }
      await writeLocalStore(freshStore);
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
        estimatedCostUsd: roundEstimatedUsd(allCostUsd),
        estimatedCostVnd: roundEstimatedVnd(allCostVnd),
      },
      today: {
        requests: todayReqs,
        promptTokens: todayPrompt,
        completionTokens: todayCompletion,
        totalTokens: todayTotal,
        estimatedCostUsd: roundEstimatedUsd(todayCostUsd),
        estimatedCostVnd: roundEstimatedVnd(todayCostVnd),
      },
      last7Days: {
        requests: weekReqs,
        totalTokens: weekTotal,
        estimatedCostUsd: roundEstimatedUsd(weekCostUsd),
        estimatedCostVnd: roundEstimatedVnd(weekCostVnd),
      },
      last30Days: {
        requests: monthReqs,
        totalTokens: monthTotal,
        estimatedCostUsd: roundEstimatedUsd(monthCostUsd),
        estimatedCostVnd: roundEstimatedVnd(monthCostVnd),
      },
      byUser: byUserTokens,
      byEndpoint,
      recentEvents: allEvents.slice(0, 20),
    },
    dailyQuota: {
      dateKey: todayDateKey,
      timezoneLabel: 'GMT+7 (VN)',
      resetsAt: new Date(nextResetMs).toISOString(),
      secondsUntilReset,
      config: quotaConfig,
      enabledKeysCount,
      rateLimitedKeysCount,
      system: {
        tokensUsed: todayTotal,
        tokensLimit: quotaConfig.dailyTokenLimit,
        tokensRemaining: Math.max(0, quotaConfig.dailyTokenLimit - todayTotal),
        tokensPct: sysTokenPct,
        tokensStatus: sysTokenStatus,
        requestsUsed: todayReqs,
        requestsLimit: effectiveRequestsLimit,
        requestsLimitIsAuto,
        requestsRemaining: Math.max(0, effectiveRequestsLimit - todayReqs),
        requestsPct: sysReqPct,
        requestsStatus: sysReqStatus,
      },
      alerts,
      dailyHistory7d,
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
