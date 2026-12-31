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
      const nextServerEntry = path.join(REPO_ROOT, 'node_modules/next/server.js');
      return nextResolve(pathToFileURL(nextServerEntry).href, context);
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
  dbUpdateUser,
  SESSION_COOKIE_NAME,
} = await import('../src/lib/auth-db.server.ts');
const { clearSystemConfigCache } = await import('../src/lib/system-config.server.ts');
const { GET: getSystemStatus } = await import('../src/app/api/system-status/route.ts');
const {
  GET: getAdminSystemConfig,
  PUT: putAdminSystemConfig,
} = await import('../src/app/api/admin/system-config/route.ts');
const { GET: getAdminAuditLogs } = await import('../src/app/api/admin/audit-logs/route.ts');
const { GET: getAdminExportCsv } = await import('../src/app/api/admin/export-csv/route.ts');
const { buildSafeCsv, serializeSafeCsvCell } = await import('../src/lib/csv-safe.ts');

function makeAuthedRequest(
  url: string,
  token: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}
): NextRequestInstance {
  const method = init.method || 'GET';
  const headers: Record<string, string> = {
    cookie: `${SESSION_COOKIE_NAME}=${token}`,
    origin: 'http://localhost:3000',
    host: 'localhost:3000',
    ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
    ...(init.headers || {}),
  };
  return new NextRequest(url, {
    method,
    headers,
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
}

test('P11: Admin Super Control Center — RBAC, System Config Rollback, Audit Log Search, CSV Formula Guard & Null-Scope Parity', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-p11-'));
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

    // Seed Owner, Scoped Admins (support-only & sys_ops-only), and regular Learner
    const users = await dbListUsers();
    const owner = users.find((u) => u.role === 'admin');
    assert.ok(owner, 'Default owner admin must exist');

    const supportAdmin = await dbCreateUser({
      username: 'p11_support_admin',
      displayName: 'Support Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['support'],
      actor: owner.username,
    });
    const sysOpsAdmin = await dbCreateUser({
      username: 'p11_sysops_admin',
      displayName: 'SysOps Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['sys_ops'],
      actor: owner.username,
    });
    const learner = await dbCreateUser({
      username: 'p11_learner',
      displayName: '=CMD() Learner',
      password: 'Password123!',
      role: 'learner',
      actor: owner.username,
    });

    const ownerToken = createSessionToken(owner);
    const supportToken = createSessionToken(supportAdmin);
    const sysOpsToken = createSessionToken(sysOpsAdmin);
    const learnerToken = createSessionToken(learner);

    // 1. Security: local_file adminScopes: null MUST NOT escalate a scoped admin to owner
    const updatedSupport = await dbUpdateUser({
      userId: supportAdmin.id,
      adminScopes: null,
      actor: owner.username,
      actorId: owner.id,
    });
    assert.deepEqual(
      updatedSupport.adminScopes,
      ['support'],
      'Passing adminScopes: null must preserve existing scopes, never escalate to owner'
    );

    // 2. Security: Regular learner is blocked (403) from all new Admin APIs
    assert.equal(
      (await getAdminSystemConfig(makeAuthedRequest('http://localhost:3000/api/admin/system-config', learnerToken))).status,
      403
    );
    assert.equal(
      (await getAdminAuditLogs(makeAuthedRequest('http://localhost:3000/api/admin/audit-logs', learnerToken))).status,
      403
    );
    assert.equal(
      (await getAdminExportCsv(makeAuthedRequest('http://localhost:3000/api/admin/export-csv?resource=users', learnerToken))).status,
      403
    );

    // 3. Security: Support-only admin cannot edit system-config (403) or export orders/audit_logs (403)
    const supportPutRes = await putAdminSystemConfig(
      makeAuthedRequest('http://localhost:3000/api/admin/system-config', supportToken, {
        method: 'PUT',
        body: {
          reason: 'Thử sửa cấu hình trái phép',
          config: { systemBanner: { enabled: true, level: 'info', title: 'Test', message: 'Hello' } },
        },
      })
    );
    assert.equal(supportPutRes.status, 403);

    const supportOrdersCsv = await getAdminExportCsv(
      makeAuthedRequest('http://localhost:3000/api/admin/export-csv?resource=orders', supportToken)
    );
    assert.equal(supportOrdersCsv.status, 403);

    // 4. Security: sys_ops admin (non-owner) can update banner, but CANNOT toggle Maintenance Mode (403)
    const sysOpsMaintRes = await putAdminSystemConfig(
      makeAuthedRequest('http://localhost:3000/api/admin/system-config', sysOpsToken, {
        method: 'PUT',
        body: {
          reason: 'Thử bật bảo trì không có quyền owner',
          config: { maintenanceMode: { enabled: true, message: 'Test' } },
        },
      })
    );
    assert.equal(sysOpsMaintRes.status, 403);

    const sysOpsBannerRes = await putAdminSystemConfig(
      makeAuthedRequest('http://localhost:3000/api/admin/system-config', sysOpsToken, {
        method: 'PUT',
        headers: { 'Idempotency-Key': 'idem-p11-banner-1' },
        body: {
          reason: 'Bật thông báo ra mắt tính năng mới',
          config: {
            systemBanner: {
              enabled: true,
              level: 'info',
              title: 'Thông báo',
              message: 'WordNest vừa cập nhật bộ đề mới!',
              ctaLabel: 'Xem ngay',
              ctaUrl: '/bang-gia',
            },
          },
        },
      })
    );
    assert.equal(sysOpsBannerRes.status, 200);
    const bannerSaved = (await sysOpsBannerRes.json()) as {
      ok: boolean;
      history: Array<{ id: string }>;
    };
    assert.equal(bannerSaved.ok, true);
    assert.ok(bannerSaved.history.length >= 1);

    // Idempotency replay returns cached 200 response without applying the new conflicting mutation
    const replayRes = await putAdminSystemConfig(
      makeAuthedRequest('http://localhost:3000/api/admin/system-config', sysOpsToken, {
        method: 'PUT',
        headers: { 'Idempotency-Key': 'idem-p11-banner-1' },
        body: {
          reason: 'Gửi lặp cùng khóa idempotency',
          config: { systemBanner: { enabled: false } },
        },
      })
    );
    assert.equal(replayRes.status, 200);
    const replayedBody = (await replayRes.json()) as {
      config: { systemBanner: { enabled: boolean } };
    };
    assert.equal(replayedBody.config.systemBanner.enabled, true);

    // 5. Public /api/system-status reflects live banner cleanly (without leaking secrets)
    const pubStatusRes = await getSystemStatus();
    assert.equal(pubStatusRes.status, 200);
    const pubStatus = (await pubStatusRes.json()) as {
      systemBanner: { enabled: boolean; title: string; ctaUrl: string };
      maintenanceMode: { enabled: boolean };
    };
    assert.equal(pubStatus.systemBanner.enabled, true);
    assert.equal(pubStatus.systemBanner.title, 'Thông báo');
    assert.equal(pubStatus.systemBanner.ctaUrl, '/bang-gia');
    assert.equal(pubStatus.maintenanceMode.enabled, false);

    // 6. Owner toggles Maintenance Mode ON, then rolls back cleanly to previous revision
    const ownerMaintRes = await putAdminSystemConfig(
      makeAuthedRequest('http://localhost:3000/api/admin/system-config', ownerToken, {
        method: 'PUT',
        headers: { 'Idempotency-Key': 'idem-p11-maint-on' },
        body: {
          reason: 'Bảo trì nâng cấp CSDL định kỳ',
          config: { maintenanceMode: { enabled: true, message: 'Đang nâng cấp 5 phút' } },
        },
      })
    );
    assert.equal(ownerMaintRes.status, 200);
    const maintData = (await ownerMaintRes.json()) as {
      config: { maintenanceMode: { enabled: boolean } };
      history: Array<{ id: string }>;
    };
    assert.equal(maintData.config.maintenanceMode.enabled, true);

    const rollbackRevId = maintData.history[0].id;
    const rollbackRes = await putAdminSystemConfig(
      makeAuthedRequest('http://localhost:3000/api/admin/system-config', ownerToken, {
        method: 'PUT',
        headers: { 'Idempotency-Key': 'idem-p11-rollback' },
        body: {
          reason: 'Hoàn tất bảo trì, khôi phục trạng thái trước',
          rollbackRevisionId: rollbackRevId,
        },
      })
    );
    assert.equal(rollbackRes.status, 200);
    const rolledBack = (await rollbackRes.json()) as {
      config: { maintenanceMode: { enabled: boolean } };
    };
    assert.equal(rolledBack.config.maintenanceMode.enabled, false);

    // 7. Searchable Audit Logs API filters denied & system-config events cleanly
    const deniedLogsRes = await getAdminAuditLogs(
      makeAuthedRequest('http://localhost:3000/api/admin/audit-logs?result=denied&limit=20', ownerToken)
    );
    assert.equal(deniedLogsRes.status, 200);
    const deniedLogs = (await deniedLogsRes.json()) as {
      ok: boolean;
      logs: Array<{ action: string; detail: string }>;
      total: number;
    };
    assert.equal(deniedLogs.ok, true);
    assert.ok(deniedLogs.total >= 2, 'Expected denied scope attempts to be recorded and queryable');

    // 8. CSV Export neutralizes formula injection (=CMD() Learner -> '=CMD() Learner) & logs audit
    assert.equal(serializeSafeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(serializeSafeCsvCell('+1+1'), "'+1+1");
    assert.equal(serializeSafeCsvCell('@evil'), "'@evil");
    assert.ok(buildSafeCsv(['Name'], [['=1+1']]).includes("'=1+1"));

    const usersCsvRes = await getAdminExportCsv(
      makeAuthedRequest('http://localhost:3000/api/admin/export-csv?resource=users', ownerToken)
    );
    assert.equal(usersCsvRes.status, 200);
    const csvText = await usersCsvRes.text();
    assert.ok(csvText.includes("'=CMD() Learner"), 'CSV export must neutralize formula-injection display names');
  } finally {
    clearSystemConfigCache();
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
