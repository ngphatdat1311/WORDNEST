import crypto from 'node:crypto';
import { parseUserAgentDeviceInfo } from './auth-crypto.server.ts';
import {
  appendLocalAudit,
  callD1Worker,
  getStorageMode,
  isCloudGatewayMode,
  readLocalDb,
  withLocalDbLock,
  writeLocalDb,
} from './auth-storage.server.ts';
import { getPlanEntitlements, resolveEffectivePlanTier } from '../plan-entitlements.ts';
import { MAX_ACTIVE_DEVICES_PER_USER, type UserDeviceRecord } from './auth-types.ts';

export { parseUserAgentDeviceInfo };

export async function dbIsDeviceActive(userId: string, deviceId: string): Promise<boolean> {
  const cleanId = String(deviceId || '').trim();
  if (!cleanId) return false;
  try {
    const devices = await dbListUserDevices(userId);
    // Fail-closed: if token carries a deviceId, it MUST exist in the user's active devices list
    return devices.some((d) => d.id === cleanId);
  } catch (err) {
    console.error('[WordNest Auth] dbIsDeviceActive failed (fail-closed):', err);
    return false;
  }
}

export async function dbListUserDevices(userId: string): Promise<UserDeviceRecord[]> {
  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? '/public/devices'
      : `/api/commercial/devices/${encodeURIComponent(userId)}`;
    const res = await callD1Worker<{ devices: UserDeviceRecord[] }>(endpoint, { method: 'GET' });
    if (!res || !Array.isArray(res.devices)) {
      throw new Error('Phản hồi danh sách thiết bị từ Cloudflare D1 không hợp lệ.');
    }
    return res.devices;
  }
  const db = await readLocalDb();
  const list = Array.isArray(db.devices?.[userId]) ? db.devices![userId] : [];
  return [...list].sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
}

export async function dbTouchUserDevice(params: {
  userId: string;
  deviceId: string;
  userAgent: string;
  maxDevices?: number;
}): Promise<{ devices: UserDeviceRecord[]; evictedDevice?: UserDeviceRecord }> {
  const cleanId = String(params.deviceId || '').trim().slice(0, 64);
  const info = parseUserAgentDeviceInfo(params.userAgent);
  const now = new Date().toISOString();
  const requestedMaxDevices =
    typeof params.maxDevices === 'number' && Number.isFinite(params.maxDevices) && params.maxDevices >= 1
      ? Math.floor(params.maxDevices)
      : undefined;

  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? '/public/devices'
      : `/api/commercial/devices/${encodeURIComponent(params.userId)}`;
    const res = await callD1Worker<{
      devices?: UserDeviceRecord[];
      evictedDevice?: UserDeviceRecord;
    }>(endpoint, {
      method: 'PUT',
      body: JSON.stringify({
        id: cleanId || `dev_${crypto.randomBytes(6).toString('hex')}`,
        deviceLabel: info.deviceLabel,
        browser: info.browser,
        os: info.os,
        maxDevices: requestedMaxDevices ?? MAX_ACTIVE_DEVICES_PER_USER,
        createdAt: now,
      }),
    });
    if (!res || !Array.isArray(res.devices)) {
      throw new Error('Phản hồi cập nhật thiết bị từ Cloudflare D1 không hợp lệ.');
    }
    return { devices: res.devices, evictedDevice: res.evictedDevice };
  }

  return withLocalDbLock(async () => {
    const db = await readLocalDb();
    if (!db.devices) db.devices = {};
    const userRecord = db.users.find((u) => u.id === params.userId);
    const effectiveMaxDevices =
      requestedMaxDevices ??
      (userRecord
        ? getPlanEntitlements(resolveEffectivePlanTier(userRecord)).maxActiveDevices
        : MAX_ACTIVE_DEVICES_PER_USER);
    const existing = Array.isArray(db.devices[params.userId]) ? [...db.devices[params.userId]] : [];
    const idx = existing.findIndex((d) => d.id === cleanId);

    if (idx >= 0) {
      existing[idx] = {
        ...existing[idx],
        browser: info.browser,
        os: info.os,
        deviceLabel: info.deviceLabel,
        lastActiveAt: now,
      };
    } else {
      existing.unshift({
        id: cleanId || `dev_${crypto.randomBytes(6).toString('hex')}`,
        userId: params.userId,
        deviceLabel: info.deviceLabel,
        browser: info.browser,
        os: info.os,
        lastActiveAt: now,
        createdAt: now,
      });
    }

    existing.sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
    let evictedDevice: UserDeviceRecord | undefined;
    while (existing.length > effectiveMaxDevices) {
      evictedDevice = existing.pop();
    }

    db.devices[params.userId] = existing;
    await writeLocalDb(db);
    return { devices: existing, evictedDevice };
  });
}

export const dbRegisterDevice = dbTouchUserDevice;

export async function dbRevokeUserDevice(params: {
  userId: string;
  deviceId: string;
  actor: string;
}): Promise<{ removed: boolean; devices: UserDeviceRecord[] }> {
  const targetId = String(params.deviceId || '').trim();
  if (!targetId) {
    throw new Error('Thiếu mã thiết bị cần đăng xuất.');
  }

  if (getStorageMode() === 'cloudflare_d1') {
    const endpoint = isCloudGatewayMode()
      ? `/public/devices?deviceId=${encodeURIComponent(targetId)}`
      : `/api/commercial/devices/${encodeURIComponent(params.userId)}?deviceId=${encodeURIComponent(targetId)}`;
    const res = await callD1Worker<{ removed?: boolean; devices?: UserDeviceRecord[] }>(endpoint, {
      method: 'DELETE',
    });
    if (!res || !Array.isArray(res.devices)) {
      throw new Error('Phản hồi đăng xuất thiết bị từ Cloudflare D1 không hợp lệ.');
    }
    return {
      removed: Boolean(res.removed),
      devices: res.devices,
    };
  }

  return withLocalDbLock(async () => {
    const db = await readLocalDb();
    if (!db.devices) db.devices = {};
    const existing = Array.isArray(db.devices[params.userId]) ? db.devices[params.userId] : [];
    const found = existing.find((d) => d.id === targetId);
    const next = existing.filter((d) => d.id !== targetId);
    db.devices[params.userId] = next;
    if (found) {
      appendLocalAudit(
        db,
        params.actor,
        'revoke_device',
        params.actor,
        `Đăng xuất từ xa thiết bị "${found.deviceLabel}" (${found.id}).`
      );
    }
    await writeLocalDb(db);
    return { removed: Boolean(found), devices: next };
  });
}

export const dbRevokeDevice = dbRevokeUserDevice;
