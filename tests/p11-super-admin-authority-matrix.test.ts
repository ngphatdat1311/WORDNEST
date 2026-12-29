import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      return nextResolve(pathToFileURL(path.join(REPO_ROOT, 'node_modules/next/server.js')).href, context);
    }
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fs.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx']) {
          const full = candidateBase + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && url.endsWith('.json')) {
      const filePath = fileURLToPath(url);
      return {
        format: 'module',
        source: `export default ${fs.readFileSync(filePath, 'utf8')};`,
        shortCircuit: true,
      };
    }
    if (url.startsWith('file://') && url.endsWith('.ts') && url.includes('/src/')) {
      const filePath = fileURLToPath(url);
      const source = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          verbatimModuleSyntax: false,
        },
      });
      return {
        format: 'module',
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
type NextRequestInstance = InstanceType<typeof NextRequest>;

const {
  createSessionToken,
  dbCreateUser,
  dbListUsers,
  SESSION_COOKIE_NAME,
} = await import('../src/lib/auth-db.server.ts');
const { clearSystemConfigCache } = await import('../src/lib/system-config.server.ts');

// Route handlers across ALL WordNest Admin & Teacher modules
const { GET: getOverview } = await import('../src/app/api/admin/overview/route.ts');
const { GET: getSystemHealth } = await import('../src/app/api/admin/system-health/route.ts');
const { GET: getUsers, POST: postUsers } = await import('../src/app/api/admin/users/route.ts');
const { PATCH: patchUser, DELETE: deleteUser } = await import('../src/app/api/admin/users/[id]/route.ts');
const {
  GET: getUserData,
  PUT: putUserData,
  DELETE: deleteUserData,
} = await import('../src/app/api/admin/users/[id]/data/route.ts');
const {
  GET: getUserDevices,
  DELETE: deleteUserDevices,
} = await import('../src/app/api/admin/users/[id]/devices/route.ts');
const { GET: getCommercialDash } = await import('../src/app/api/admin/commercial/dashboard/route.ts');
const { POST: postManualActivate } = await import('../src/app/api/admin/commercial/orders/manual-activate/route.ts');
const { POST: postCoupons } = await import('../src/app/api/admin/commercial/coupons/route.ts');
const { PATCH: patchFeedback } = await import('../src/app/api/admin/commercial/feedback/route.ts');
const { GET: getChatReports } = await import('../src/app/api/admin/chat/reports/route.ts');
const { GET: getAiKeys, POST: postAiKeys } = await import('../src/app/api/admin/ai-keys/route.ts');
const { PATCH: patchAiKey, DELETE: deleteAiKey } = await import('../src/app/api/admin/ai-keys/[id]/route.ts');
const { GET: getTelemetry, PUT: putTelemetry } = await import('../src/app/api/admin/telemetry/route.ts');
const { GET: getSystemConfig, PUT: putSystemConfig } = await import('../src/app/api/admin/system-config/route.ts');
const { GET: getAuditLogs } = await import('../src/app/api/admin/audit-logs/route.ts');
const { GET: getExportCsv } = await import('../src/app/api/admin/export-csv/route.ts');
const { GET: getExportAll } = await import('../src/app/api/admin/export-all/route.ts');
const { GET: getTeacherClasses, POST: postTeacherClasses } = await import('../src/app/api/teacher/classes/route.ts');
const { POST: postTeacherClassAction } = await import('../src/app/api/teacher/classes/[id]/route.ts');

function reqAs(
  url: string,
  token: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}
): NextRequestInstance {
  return new NextRequest(url, {
    method: init.method || 'GET',
    headers: {
      cookie: `${SESSION_COOKIE_NAME}=${token}`,
      origin: 'http://localhost:3000',
      host: 'localhost:3000',
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
}

test('FINAL SUPER ADMIN AUTHORITY VERIFICATION — Owner vs Scoped Admin vs Learner across all platform modules', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-p11-authority-'));
  const prevEnv = {
    WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
  };

  try {
    process.env.WORDNEST_DATA_DIR = tmpDir;
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    delete process.env.WORDNEST_D1_WORKER_URL;
    delete process.env.WORDNEST_D1_API_SECRET;
    delete process.env.WORDNEST_CLOUD_URL;
    clearSystemConfigCache();

    const users = await dbListUsers();
    const owner = users.find((u) => u.role === 'admin');
    assert.ok(owner, 'Seeded Owner account must exist');

    const supportAdmin = await dbCreateUser({
      username: 'auth_support',
      displayName: 'Support Admin',
      password: 'Password@123',
      role: 'admin',
      adminScopes: ['support'],
      actor: owner.username,
    });
    const learner = await dbCreateUser({
      username: 'auth_learner',
      displayName: 'Regular Learner',
      password: 'Password@123',
      role: 'learner',
      actor: owner.username,
    });

    const ownerTok = createSessionToken(owner);
    const supportTok = createSessionToken(supportAdmin);
    const learnerTok = createSessionToken(learner);

    // ─── 1. LEARNER MUST BE BLOCKED (403) ON EVERY ADMIN & TEACHER ROUTE ───
    const learnerProbes = [
      await getOverview(reqAs('http://localhost:3000/api/admin/overview', learnerTok)),
      await getSystemHealth(reqAs('http://localhost:3000/api/admin/system-health', learnerTok)),
      await getUsers(reqAs('http://localhost:3000/api/admin/users', learnerTok)),
      await getCommercialDash(reqAs('http://localhost:3000/api/admin/commercial/dashboard', learnerTok)),
      await getChatReports(reqAs('http://localhost:3000/api/admin/chat/reports', learnerTok)),
      await getAiKeys(reqAs('http://localhost:3000/api/admin/ai-keys', learnerTok)),
      await getTelemetry(reqAs('http://localhost:3000/api/admin/telemetry', learnerTok)),
      await getSystemConfig(reqAs('http://localhost:3000/api/admin/system-config', learnerTok)),
      await getAuditLogs(reqAs('http://localhost:3000/api/admin/audit-logs', learnerTok)),
      await getExportCsv(reqAs('http://localhost:3000/api/admin/export-csv?resource=users', learnerTok)),
      await getExportAll(reqAs('http://localhost:3000/api/admin/export-all', learnerTok)),
      await getTeacherClasses(reqAs('http://localhost:3000/api/teacher/classes', learnerTok)),
    ];
    for (const res of learnerProbes) {
      assert.equal(res.status, 403, `Learner must receive 403, got ${res.status}`);
    }

    // ─── 2. SCOPED ADMIN (support-only) STRICTLY BLOCKED OUTSIDE SCOPE & OWNER-ONLY ACTIONS ───
    assert.equal(
      (await getCommercialDash(reqAs('http://localhost:3000/api/admin/commercial/dashboard', supportTok))).status,
      403
    );
    assert.equal(
      (await postManualActivate(reqAs('http://localhost:3000/api/admin/commercial/orders/manual-activate', supportTok, {
        method: 'POST',
        body: { userId: learner.id, planTier: 'pro', durationDays: 30, reason: 'Thử vượt quyền billing' },
      }))).status,
      403
    );
    assert.equal(
      (await postCoupons(reqAs('http://localhost:3000/api/admin/commercial/coupons', supportTok, {
        method: 'POST',
        body: { code: 'HACK10', kind: 'percent', discountValue: 10 },
      }))).status,
      403
    );
    assert.equal(
      (await patchFeedback(reqAs('http://localhost:3000/api/admin/commercial/feedback', supportTok, {
        method: 'PATCH',
        body: { id: 'fb_1', status: 'resolved' },
      }))).status,
      403
    );
    assert.equal((await getAiKeys(reqAs('http://localhost:3000/api/admin/ai-keys', supportTok))).status, 403);
    assert.equal((await getTelemetry(reqAs('http://localhost:3000/api/admin/telemetry', supportTok))).status, 403);
    assert.equal((await getExportAll(reqAs('http://localhost:3000/api/admin/export-all', supportTok))).status, 403);
    assert.equal(
      (await getExportCsv(reqAs('http://localhost:3000/api/admin/export-csv?resource=orders', supportTok))).status,
      403
    );
    assert.equal(
      (await getExportCsv(reqAs('http://localhost:3000/api/admin/export-csv?resource=audit_logs', supportTok))).status,
      403
    );

    // Support admin GET /api/admin/system-config accurately reports canEditConfig=false, canToggleMaintenance=false
    const supCfgRes = await getSystemConfig(reqAs('http://localhost:3000/api/admin/system-config', supportTok));
    assert.equal(supCfgRes.status, 200);
    const supCfgBody = (await supCfgRes.json()) as { canEditConfig: boolean; canToggleMaintenance: boolean };
    assert.equal(supCfgBody.canEditConfig, false);
    assert.equal(supCfgBody.canToggleMaintenance, false);

    // Support admin cannot self-escalate to owner or delete a user or mutate user data
    assert.equal(
      (await patchUser(
        reqAs(`http://localhost:3000/api/admin/users/${supportAdmin.id}`, supportTok, {
          method: 'PATCH',
          body: { adminScopes: ['owner'], reason: 'Tự leo thang owner' },
        }),
        { params: Promise.resolve({ id: supportAdmin.id }) }
      )).status,
      403
    );
    assert.equal(
      (await deleteUser(
        reqAs(`http://localhost:3000/api/admin/users/${learner.id}`, supportTok, {
          method: 'DELETE',
          body: { reason: 'Support thử xóa user' },
        }),
        { params: Promise.resolve({ id: learner.id }) }
      )).status,
      403
    );
    assert.equal(
      (await deleteUserData(
        reqAs(`http://localhost:3000/api/admin/users/${learner.id}/data`, supportTok, {
          method: 'DELETE',
          body: { reason: 'Support thử xóa data' },
        }),
        { params: Promise.resolve({ id: learner.id }) }
      )).status,
      403
    );

    // ─── 3. OWNER (SUPER ADMIN) FULL AUTHORITY ACROSS ALL MODULES ───
    // 3A. Overview, Health, Audit Logs, Export All
    assert.equal((await getOverview(reqAs('http://localhost:3000/api/admin/overview', ownerTok))).status, 200);
    assert.equal((await getSystemHealth(reqAs('http://localhost:3000/api/admin/system-health', ownerTok))).status, 200);
    assert.equal((await getAuditLogs(reqAs('http://localhost:3000/api/admin/audit-logs', ownerTok))).status, 200);
    assert.equal((await getExportAll(reqAs('http://localhost:3000/api/admin/export-all', ownerTok))).status, 200);

    // 3B. Users & Devices: Create, Suspend, Restore, Grant/Revoke Owner, Devices, Data GET/PUT/DELETE, Delete User
    const createdUserRes = await postUsers(
      reqAs('http://localhost:3000/api/admin/users', ownerTok, {
        method: 'POST',
        body: { username: 'owner_test_usr', displayName: 'Test User', password: 'Password@123', role: 'learner' },
      })
    );
    assert.equal(createdUserRes.status, 201);
    const createdUser = ((await createdUserRes.json()) as { user: { id: string } }).user;

    // Suspend -> Restore
    assert.equal(
      (await patchUser(
        reqAs(`http://localhost:3000/api/admin/users/${createdUser.id}`, ownerTok, {
          method: 'PATCH',
          body: { disabled: true, reason: 'Owner khóa tài khoản vi phạm' },
        }),
        { params: Promise.resolve({ id: createdUser.id }) }
      )).status,
      200
    );
    assert.equal(
      (await patchUser(
        reqAs(`http://localhost:3000/api/admin/users/${createdUser.id}`, ownerTok, {
          method: 'PATCH',
          body: { disabled: false, reason: 'Owner mở khóa tài khoản' },
        }),
        { params: Promise.resolve({ id: createdUser.id }) }
      )).status,
      200
    );

    // Grant & Revoke Owner scope on another admin
    assert.equal(
      (await patchUser(
        reqAs(`http://localhost:3000/api/admin/users/${supportAdmin.id}`, ownerTok, {
          method: 'PATCH',
          body: { adminScopes: ['owner'], reason: 'Owner cấp quyền Super Admin tạm' },
        }),
        { params: Promise.resolve({ id: supportAdmin.id }) }
      )).status,
      200
    );
    assert.equal(
      (await patchUser(
        reqAs(`http://localhost:3000/api/admin/users/${supportAdmin.id}`, ownerTok, {
          method: 'PATCH',
          body: { adminScopes: ['support'], reason: 'Owner hạ lại quyền support' },
        }),
        { params: Promise.resolve({ id: supportAdmin.id }) }
      )).status,
      200
    );

    // Last Owner safeguard: Owner CANNOT self-disable or self-delete when sole owner
    assert.equal(
      (await patchUser(
        reqAs(`http://localhost:3000/api/admin/users/${owner.id}`, ownerTok, {
          method: 'PATCH',
          body: { disabled: true, reason: 'Thử tự khóa owner cuối cùng' },
        }),
        { params: Promise.resolve({ id: owner.id }) }
      )).status,
      400
    );
    assert.equal(
      (await deleteUser(
        reqAs(`http://localhost:3000/api/admin/users/${owner.id}`, ownerTok, {
          method: 'DELETE',
          body: { reason: 'Thử tự xóa owner cuối cùng' },
        }),
        { params: Promise.resolve({ id: owner.id }) }
      )).status,
      400
    );

    // Devices & User Data
    assert.equal(
      (await getUserDevices(
        reqAs(`http://localhost:3000/api/admin/users/${createdUser.id}/devices`, ownerTok),
        { params: Promise.resolve({ id: createdUser.id }) }
      )).status,
      200
    );
    assert.equal(
      (await deleteUserDevices(
        reqAs(`http://localhost:3000/api/admin/users/${createdUser.id}/devices`, ownerTok, {
          method: 'DELETE',
          body: { revokeAll: true, reason: 'Đăng xuất từ xa toàn bộ thiết bị' },
        }),
        { params: Promise.resolve({ id: createdUser.id }) }
      )).status,
      200
    );
    assert.equal(
      (await getUserData(
        reqAs(`http://localhost:3000/api/admin/users/${createdUser.id}/data`, ownerTok),
        { params: Promise.resolve({ id: createdUser.id }) }
      )).status,
      200
    );
    assert.equal(
      (await putUserData(
        reqAs(`http://localhost:3000/api/admin/users/${createdUser.id}/data`, ownerTok, {
          method: 'PUT',
          body: { payload: { folders: [], examHistory: [] }, reason: 'Owner khôi phục tiến độ sạch' },
        }),
        { params: Promise.resolve({ id: createdUser.id }) }
      )).status,
      200
    );
    assert.equal(
      (await deleteUserData(
        reqAs(`http://localhost:3000/api/admin/users/${createdUser.id}/data`, ownerTok, {
          method: 'DELETE',
          body: { reason: 'Owner xóa dữ liệu học viên theo yêu cầu' },
        }),
        { params: Promise.resolve({ id: createdUser.id }) }
      )).status,
      200
    );

    // 3C. Commercial: Dashboard, Subscription Grant & Downgrade, Coupons, Feedback, Chat Reports
    assert.equal((await getCommercialDash(reqAs('http://localhost:3000/api/admin/commercial/dashboard', ownerTok))).status, 200);
    assert.equal(
      (await postManualActivate(reqAs('http://localhost:3000/api/admin/commercial/orders/manual-activate', ownerTok, {
        method: 'POST',
        headers: { 'Idempotency-Key': 'auth-grant-pro' },
        body: { userId: createdUser.id, planTier: 'pro', durationDays: 30, reason: 'Owner kích hoạt gói Pro kiểm chứng' },
      }))).status,
      200
    );
    assert.equal(
      (await postManualActivate(reqAs('http://localhost:3000/api/admin/commercial/orders/manual-activate', ownerTok, {
        method: 'POST',
        headers: { 'Idempotency-Key': 'auth-downgrade-free' },
        body: { userId: createdUser.id, planTier: 'free', durationDays: 1, reason: 'Owner hạ gói về Free sau hoàn tiền' },
      }))).status,
      200
    );
    assert.equal(
      (await postCoupons(reqAs('http://localhost:3000/api/admin/commercial/coupons', ownerTok, {
        method: 'POST',
        headers: { 'Idempotency-Key': 'auth-coupon-1' },
        body: { code: 'OWNER20', kind: 'percent', discountValue: 20, maxUses: 10 },
      }))).status,
      201
    );
    assert.equal(
      (await patchFeedback(reqAs('http://localhost:3000/api/admin/commercial/feedback', ownerTok, {
        method: 'PATCH',
        body: { id: 'fb_nonexistent', status: 'resolved' },
      }))).status,
      200
    );
    assert.equal((await getChatReports(reqAs('http://localhost:3000/api/admin/chat/reports', ownerTok))).status, 200);

    // 3D. Teacher Classes: List, Create, Create Assignment
    assert.equal((await getTeacherClasses(reqAs('http://localhost:3000/api/teacher/classes', ownerTok))).status, 200);
    const clsRes = await postTeacherClasses(
      reqAs('http://localhost:3000/api/teacher/classes', ownerTok, {
        method: 'POST',
        body: { name: 'Lớp Kiểm Chứng Owner', targetTrack: 'TOEIC 600', seatLimit: 30 },
      })
    );
    assert.equal(clsRes.status, 201);
    const clsId = ((await clsRes.json()) as { classroom: { id: string } }).classroom.id;
    assert.equal(
      (await postTeacherClassAction(
        reqAs(`http://localhost:3000/api/teacher/classes/${clsId}`, ownerTok, {
          method: 'POST',
          body: { action: 'create_assignment', title: 'Bài tập tuần 1', examId: 'toeic-ai-450-t1-rc' },
        }),
        { params: Promise.resolve({ id: clsId }) }
      )).status,
      200
    );

    // 3E. AI Keys & Telemetry Quota Config
    assert.equal((await getAiKeys(reqAs('http://localhost:3000/api/admin/ai-keys', ownerTok))).status, 200);
    const aiAddRes = await postAiKeys(
      reqAs('http://localhost:3000/api/admin/ai-keys', ownerTok, {
        method: 'POST',
        body: { label: 'Owner Test Key', apiKey: 'AIzaSyFakeKeyForLocalAuthorityTest0000001' },
      })
    );
    assert.equal(aiAddRes.status, 201);
    const aiKeyId = ((await aiAddRes.json()) as { key: { id: string } }).key.id;
    assert.equal(
      (await patchAiKey(
        reqAs(`http://localhost:3000/api/admin/ai-keys/${aiKeyId}`, ownerTok, {
          method: 'PATCH',
          body: { enabled: false },
        }),
        { params: Promise.resolve({ id: aiKeyId }) }
      )).status,
      200
    );
    assert.equal(
      (await deleteAiKey(
        reqAs(`http://localhost:3000/api/admin/ai-keys/${aiKeyId}`, ownerTok, { method: 'DELETE' }),
        { params: Promise.resolve({ id: aiKeyId }) }
      )).status,
      200
    );
    assert.equal((await getTelemetry(reqAs('http://localhost:3000/api/admin/telemetry', ownerTok))).status, 200);
    assert.equal(
      (await putTelemetry(reqAs('http://localhost:3000/api/admin/telemetry', ownerTok, {
        method: 'PUT',
        body: { dailyTokenLimit: 5000000, dailyRequestLimit: 2000, warnThresholdPct: 80 },
      }))).status,
      200
    );

    // 3F. System Config + Maintenance Mode + Rollback
    const ownerCfgRes = await getSystemConfig(reqAs('http://localhost:3000/api/admin/system-config', ownerTok));
    assert.equal(ownerCfgRes.status, 200);
    const ownerCfg = (await ownerCfgRes.json()) as { canEditConfig: boolean; canToggleMaintenance: boolean };
    assert.equal(ownerCfg.canEditConfig, true);
    assert.equal(ownerCfg.canToggleMaintenance, true);

    const maintOnRes = await putSystemConfig(
      reqAs('http://localhost:3000/api/admin/system-config', ownerTok, {
        method: 'PUT',
        headers: { 'Idempotency-Key': 'auth-maint-on' },
        body: { reason: 'Owner bật bảo trì kiểm chứng', config: { maintenanceMode: { enabled: true } } },
      })
    );
    assert.equal(maintOnRes.status, 200);
    const revId = ((await maintOnRes.json()) as { history: Array<{ id: string }> }).history[0].id;
    assert.equal(
      (await putSystemConfig(
        reqAs('http://localhost:3000/api/admin/system-config', ownerTok, {
          method: 'PUT',
          headers: { 'Idempotency-Key': 'auth-maint-rb' },
          body: { reason: 'Owner khôi phục cấu hình', rollbackRevisionId: revId },
        })
      )).status,
      200
    );

    // 3G. CSV Export across ALL 6 resources
    for (const resource of ['users', 'orders', 'audit_logs', 'coupons', 'waitlist', 'feedback']) {
      const csvRes = await getExportCsv(
        reqAs(`http://localhost:3000/api/admin/export-csv?resource=${resource}`, ownerTok)
      );
      assert.equal(csvRes.status, 200, `Owner CSV export failed for ${resource}`);
    }

    // 3H. Owner deletes the synthetic test user cleanly
    assert.equal(
      (await deleteUser(
        reqAs(`http://localhost:3000/api/admin/users/${createdUser.id}`, ownerTok, {
          method: 'DELETE',
          headers: { 'Idempotency-Key': 'auth-del-user' },
          body: { reason: 'Owner xóa tài khoản test sau kiểm chứng' },
        }),
        { params: Promise.resolve({ id: createdUser.id }) }
      )).status,
      200
    );
  } finally {
    if (prevEnv.WORDNEST_DATA_DIR === undefined) delete process.env.WORDNEST_DATA_DIR;
    else process.env.WORDNEST_DATA_DIR = prevEnv.WORDNEST_DATA_DIR;
    if (prevEnv.WORDNEST_AUTH_MODE === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevEnv.WORDNEST_AUTH_MODE;
    if (prevEnv.WORDNEST_D1_WORKER_URL !== undefined) process.env.WORDNEST_D1_WORKER_URL = prevEnv.WORDNEST_D1_WORKER_URL;
    if (prevEnv.WORDNEST_D1_API_SECRET !== undefined) process.env.WORDNEST_D1_API_SECRET = prevEnv.WORDNEST_D1_API_SECRET;
    if (prevEnv.WORDNEST_CLOUD_URL !== undefined) process.env.WORDNEST_CLOUD_URL = prevEnv.WORDNEST_CLOUD_URL;
    clearSystemConfigCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
