import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  callD1WorkerJson,
  getCloudGatewayUrl,
  getStorageMode,
  isCloudGatewayMode,
} from './auth/auth-storage.server.ts';

import {
  applyMaintenanceEnvOverride,
  DEFAULT_MAINTENANCE_CONFIG,
  normalizeMaintenanceConfig,
  toPublicMaintenanceStatus,
  type MaintenanceConfig,
  type MaintenanceModeKind,
  type PublicMaintenanceStatus,
} from './maintenance-mode.ts';

export type { MaintenanceConfig, MaintenanceModeKind, PublicMaintenanceStatus };
export type SystemBannerLevel = 'info' | 'warning' | 'critical';

export interface WordNestSystemConfig {
  maintenanceMode: MaintenanceConfig;
  systemBanner: {
    enabled: boolean;
    level: SystemBannerLevel;
    title: string;
    message: string;
    ctaLabel: string;
    ctaUrl: string;
  };
  featureFlags: {
    enableSelfSignup: boolean;
    enableAiTutor: boolean;
    enableCommunityChat: boolean;
    enablePayosCheckout: boolean;
  };
  limits: {
    maxUploadMb: number;
    freeDailyTutorTurns: number;
  };
  updatedAt: string;
  updatedBy: string;
}

export interface SystemConfigRevision {
  id: string;
  savedAt: string;
  actor: string;
  reason: string;
  summary: string;
  snapshot: WordNestSystemConfig;
}

export interface PublicSystemStatus {
  maintenanceMode: PublicMaintenanceStatus;
  systemBanner: {
    enabled: boolean;
    level: SystemBannerLevel;
    title: string;
    message: string;
    ctaLabel: string;
    ctaUrl: string;
  };
  featureFlags: {
    enableSelfSignup: boolean;
    enableAiTutor: boolean;
    enableCommunityChat: boolean;
    enablePayosCheckout: boolean;
  };
  updatedAt: string;
}

const SYSTEM_CONFIG_KEY = 'system_config_v1';
const SYSTEM_CONFIG_HISTORY_KEY = 'system_config_history_v1';
const MAX_CONFIG_REVISIONS = 10;

export const DEFAULT_SYSTEM_CONFIG: WordNestSystemConfig = {
  maintenanceMode: { ...DEFAULT_MAINTENANCE_CONFIG },
  systemBanner: {
    enabled: false,
    level: 'info',
    title: '',
    message: '',
    ctaLabel: '',
    ctaUrl: '',
  },
  featureFlags: {
    enableSelfSignup: true,
    enableAiTutor: true,
    enableCommunityChat: true,
    enablePayosCheckout: true,
  },
  limits: {
    maxUploadMb: 15,
    freeDailyTutorTurns: 3,
  },
  updatedAt: '',
  updatedBy: 'system',
};

function sanitizeCtaUrl(raw: unknown): string {
  const s = String(raw || '').trim().slice(0, 300);
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    // Reject unsafe protocols like javascript: or data:
  }
  return '';
}

export function normalizeSystemConfig(
  raw: unknown,
  fallback: WordNestSystemConfig = DEFAULT_SYSTEM_CONFIG
): WordNestSystemConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const maint =
    obj.maintenanceMode && typeof obj.maintenanceMode === 'object'
      ? (obj.maintenanceMode as Record<string, unknown>)
      : {};
  const banner =
    obj.systemBanner && typeof obj.systemBanner === 'object'
      ? (obj.systemBanner as Record<string, unknown>)
      : {};
  const flags =
    obj.featureFlags && typeof obj.featureFlags === 'object'
      ? (obj.featureFlags as Record<string, unknown>)
      : {};
  const limits =
    obj.limits && typeof obj.limits === 'object'
      ? (obj.limits as Record<string, unknown>)
      : {};

  const rawLevel = String(banner.level || fallback.systemBanner.level).trim().toLowerCase();
  const level: SystemBannerLevel =
    rawLevel === 'warning' || rawLevel === 'critical' ? rawLevel : 'info';

  const maxUploadMb =
    typeof limits.maxUploadMb === 'number' && Number.isFinite(limits.maxUploadMb)
      ? Math.max(1, Math.min(50, Math.round(limits.maxUploadMb)))
      : fallback.limits.maxUploadMb;
  const freeDailyTutorTurns =
    typeof limits.freeDailyTutorTurns === 'number' && Number.isFinite(limits.freeDailyTutorTurns)
      ? Math.max(0, Math.min(50, Math.round(limits.freeDailyTutorTurns)))
      : fallback.limits.freeDailyTutorTurns;

  return {
    maintenanceMode: normalizeMaintenanceConfig(maint, fallback.maintenanceMode),
    systemBanner: {
      enabled: typeof banner.enabled === 'boolean' ? banner.enabled : fallback.systemBanner.enabled,
      level,
      title:
        typeof banner.title === 'string'
          ? banner.title.trim().slice(0, 120)
          : fallback.systemBanner.title,
      message:
        typeof banner.message === 'string'
          ? banner.message.trim().slice(0, 400)
          : fallback.systemBanner.message,
      ctaLabel:
        typeof banner.ctaLabel === 'string'
          ? banner.ctaLabel.trim().slice(0, 40)
          : fallback.systemBanner.ctaLabel,
      ctaUrl:
        typeof banner.ctaUrl === 'string'
          ? sanitizeCtaUrl(banner.ctaUrl)
          : fallback.systemBanner.ctaUrl,
    },
    featureFlags: {
      enableSelfSignup:
        typeof flags.enableSelfSignup === 'boolean'
          ? flags.enableSelfSignup
          : fallback.featureFlags.enableSelfSignup,
      enableAiTutor:
        typeof flags.enableAiTutor === 'boolean'
          ? flags.enableAiTutor
          : fallback.featureFlags.enableAiTutor,
      enableCommunityChat:
        typeof flags.enableCommunityChat === 'boolean'
          ? flags.enableCommunityChat
          : fallback.featureFlags.enableCommunityChat,
      enablePayosCheckout:
        typeof flags.enablePayosCheckout === 'boolean'
          ? flags.enablePayosCheckout
          : fallback.featureFlags.enablePayosCheckout,
    },
    limits: {
      maxUploadMb,
      freeDailyTutorTurns,
    },
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : fallback.updatedAt,
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : fallback.updatedBy,
  };
}

function getLocalConfigStorePath(): string {
  const dir = process.env.WORDNEST_DATA_DIR?.trim() || path.join(process.cwd(), '.wordnest-data');
  return path.join(dir, 'system-config.json');
}

function readLocalStore(): {
  config: WordNestSystemConfig;
  history: SystemConfigRevision[];
} {
  try {
    const file = getLocalConfigStorePath();
    if (!fs.existsSync(file)) {
      return { config: { ...DEFAULT_SYSTEM_CONFIG }, history: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      config?: unknown;
      history?: SystemConfigRevision[];
    };
    return {
      config: normalizeSystemConfig(parsed.config),
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, MAX_CONFIG_REVISIONS) : [],
    };
  } catch {
    return { config: { ...DEFAULT_SYSTEM_CONFIG }, history: [] };
  }
}

function writeLocalStore(data: {
  config: WordNestSystemConfig;
  history: SystemConfigRevision[];
}): void {
  const file = getLocalConfigStorePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

let cachedConfig: { value: WordNestSystemConfig; expiresAt: number } | null = null;
const CONFIG_CACHE_TTL_MS = 30_000;

export function clearSystemConfigCache(): void {
  cachedConfig = null;
}

export async function getSystemConfig(
  options: { bypassCache?: boolean; ignoreEnvOverride?: boolean } = {}
): Promise<WordNestSystemConfig> {
  const applyEnvIfNeeded = (cfg: WordNestSystemConfig): WordNestSystemConfig => {
    if (options.ignoreEnvOverride) return cfg;
    const effectiveMaintenance = applyMaintenanceEnvOverride(cfg.maintenanceMode, process.env);
    if (effectiveMaintenance === cfg.maintenanceMode) return cfg;
    return {
      ...cfg,
      maintenanceMode: effectiveMaintenance,
    };
  };

  if (!options.bypassCache && cachedConfig && Date.now() < cachedConfig.expiresAt) {
    return applyEnvIfNeeded(cachedConfig.value);
  }

  let config: WordNestSystemConfig = { ...DEFAULT_SYSTEM_CONFIG };
  if (getStorageMode() === 'cloudflare_d1') {
    try {
      if (isCloudGatewayMode()) {
        const base = getCloudGatewayUrl();
        if (base) {
          const r = await fetch(`${base}/public/system-status`, {
            method: 'GET',
            cache: 'no-store',
            signal: AbortSignal.timeout(3000),
          });
          if (r.ok) {
            const payload = (await r.json().catch(() => null)) as { value?: unknown } | null;
            if (payload?.value) {
              config = normalizeSystemConfig(payload.value);
            }
          }
        }
      } else {
        const res = await callD1WorkerJson<{ value?: unknown }>(`/api/admin/settings/${SYSTEM_CONFIG_KEY}`, {
          method: 'GET',
        });
        if (res?.value) {
          config = normalizeSystemConfig(res.value);
        }
      }
    } catch {
      // Fail-open to safe defaults if D1 Worker is temporarily unreachable
    }
  } else {
    config = readLocalStore().config;
  }

  cachedConfig = { value: config, expiresAt: Date.now() + CONFIG_CACHE_TTL_MS };
  return applyEnvIfNeeded(config);
}

export async function getSystemConfigHistory(): Promise<SystemConfigRevision[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    try {
      const res = await callD1WorkerJson<{ value?: unknown }>(
        `/api/admin/settings/${SYSTEM_CONFIG_HISTORY_KEY}`,
        { method: 'GET' }
      );
      if (Array.isArray(res?.value)) {
        return (res.value as SystemConfigRevision[]).slice(0, MAX_CONFIG_REVISIONS);
      }
      return [];
    } catch {
      return [];
    }
  }
  return readLocalStore().history;
}

export function summarizeConfigDiff(prev: WordNestSystemConfig, next: WordNestSystemConfig): string {
  const parts: string[] = [];
  if (prev.maintenanceMode.enabled !== next.maintenanceMode.enabled) {
    parts.push(`Bảo trì=${next.maintenanceMode.enabled ? 'BẬT' : 'TẮT'}`);
  }
  if (prev.maintenanceMode.mode !== next.maintenanceMode.mode) {
    parts.push(
      `Loại bảo trì=${next.maintenanceMode.mode === 'updating' ? 'Cập nhật mới' : 'Bảo trì'}`
    );
  }
  if (
    prev.maintenanceMode.title !== next.maintenanceMode.title ||
    prev.maintenanceMode.message !== next.maintenanceMode.message ||
    prev.maintenanceMode.estimatedEndAt !== next.maintenanceMode.estimatedEndAt ||
    prev.maintenanceMode.startsAt !== next.maintenanceMode.startsAt
  ) {
    parts.push('Cập nhật chi tiết bảo trì');
  }
  if (
    prev.systemBanner.enabled !== next.systemBanner.enabled ||
    prev.systemBanner.title !== next.systemBanner.title ||
    prev.systemBanner.message !== next.systemBanner.message ||
    prev.systemBanner.level !== next.systemBanner.level
  ) {
    parts.push(`Thông báo=${next.systemBanner.enabled ? `${next.systemBanner.level}` : 'TẮT'}`);
  }
  for (const flagKey of [
    'enableSelfSignup',
    'enableAiTutor',
    'enableCommunityChat',
    'enablePayosCheckout',
  ] as const) {
    if (prev.featureFlags[flagKey] !== next.featureFlags[flagKey]) {
      parts.push(`${flagKey}=${next.featureFlags[flagKey] ? 'ON' : 'OFF'}`);
    }
  }
  if (prev.limits.maxUploadMb !== next.limits.maxUploadMb) {
    parts.push(`maxUploadMb=${next.limits.maxUploadMb}`);
  }
  if (prev.limits.freeDailyTutorTurns !== next.limits.freeDailyTutorTurns) {
    parts.push(`freeDailyTutorTurns=${next.limits.freeDailyTutorTurns}`);
  }
  return parts.length > 0 ? parts.join(', ') : 'Cập nhật cấu hình hệ thống';
}

export async function saveSystemConfig(params: {
  nextConfig: WordNestSystemConfig;
  actor: string;
  reason: string;
}): Promise<{ config: WordNestSystemConfig; history: SystemConfigRevision[]; summary: string }> {
  const prev = await getSystemConfig({ bypassCache: true, ignoreEnvOverride: true });
  const nowIso = new Date().toISOString();
  const normalized: WordNestSystemConfig = {
    ...normalizeSystemConfig(params.nextConfig, prev),
    updatedAt: nowIso,
    updatedBy: params.actor,
  };
  const summary = summarizeConfigDiff(prev, normalized);
  const existingHistory = await getSystemConfigHistory();
  const revision: SystemConfigRevision = {
    id: `cfg_${crypto.randomBytes(6).toString('hex')}`,
    savedAt: nowIso,
    actor: params.actor,
    reason: params.reason,
    summary,
    snapshot: prev,
  };
  const nextHistory = [revision, ...existingHistory].slice(0, MAX_CONFIG_REVISIONS);

  if (getStorageMode() === 'cloudflare_d1') {
    await callD1WorkerJson(`/api/admin/settings/${SYSTEM_CONFIG_KEY}`, {
      method: 'PUT',
      body: JSON.stringify({ value: normalized }),
    });
    await callD1WorkerJson(`/api/admin/settings/${SYSTEM_CONFIG_HISTORY_KEY}`, {
      method: 'PUT',
      body: JSON.stringify({ value: nextHistory }),
    });
  } else {
    writeLocalStore({ config: normalized, history: nextHistory });
  }

  cachedConfig = { value: normalized, expiresAt: Date.now() + CONFIG_CACHE_TTL_MS };
  return { config: normalized, history: nextHistory, summary };
}

export function toPublicSystemStatus(config: WordNestSystemConfig): PublicSystemStatus {
  return {
    maintenanceMode: toPublicMaintenanceStatus(config.maintenanceMode),
    systemBanner: {
      enabled: config.systemBanner.enabled,
      level: config.systemBanner.level,
      title: config.systemBanner.title,
      message: config.systemBanner.message,
      ctaLabel: config.systemBanner.ctaLabel,
      ctaUrl: config.systemBanner.ctaUrl,
    },
    featureFlags: { ...config.featureFlags },
    updatedAt: config.updatedAt,
  };
}
