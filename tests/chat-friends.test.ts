import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import worker from '../cloudflare/d1-worker/src/index.ts';
import { signScopedPayload } from '../cloudflare/d1-worker/src/helpers.ts';
import type {
  D1Database,
  D1PreparedStatement,
  Env,
  ExecutionContext,
} from '../cloudflare/d1-worker/src/types.ts';
import {
  CHAT_LIMITS,
  formatWordNestHandle,
  normalizeFriendHandleQuery,
  sanitizeFriendRequestNote,
} from '../src/lib/chat-types.ts';
import {
  computePasswordVersionAsync,
  hashPasswordPbkdf2,
  SESSION_COOKIE_NAME,
} from '../src/lib/shared-auth-core.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');
const SCHEMA_SQL_PATH = path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql');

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
const authDb = (await import('../src/lib/auth-db.server.ts')) as typeof import('../src/lib/auth-db.server.ts');
const rateLimit = (await import(
  '../src/lib/api-rate-limit.server.ts'
)) as typeof import('../src/lib/api-rate-limit.server.ts');
const teacherDb = (await import(
  '../src/lib/teacher-portal-db.server.ts'
)) as typeof import('../src/lib/teacher-portal-db.server.ts');

const friendsRoute = (await import(
  '../src/app/api/chat/friends/route.ts'
)) as typeof import('../src/app/api/chat/friends/route.ts');
const friendsLookupRoute = (await import(
  '../src/app/api/chat/friends/lookup/route.ts'
)) as typeof import('../src/app/api/chat/friends/lookup/route.ts');
const friendsRequestsRoute = (await import(
  '../src/app/api/chat/friends/requests/route.ts'
)) as typeof import('../src/app/api/chat/friends/requests/route.ts');
const friendsRequestByIdRoute = (await import(
  '../src/app/api/chat/friends/requests/[id]/route.ts'
)) as typeof import('../src/app/api/chat/friends/requests/[id]/route.ts');
const conversationsRoute = (await import(
  '../src/app/api/chat/conversations/route.ts'
)) as typeof import('../src/app/api/chat/conversations/route.ts');
const messagesRoute = (await import(
  '../src/app/api/chat/conversations/[id]/messages/route.ts'
)) as typeof import('../src/app/api/chat/conversations/[id]/messages/route.ts');
const readRoute = (await import(
  '../src/app/api/chat/conversations/[id]/read/route.ts'
)) as typeof import('../src/app/api/chat/conversations/[id]/read/route.ts');
const blocksRoute = (await import(
  '../src/app/api/chat/blocks/route.ts'
)) as typeof import('../src/app/api/chat/blocks/route.ts');
const contactsRoute = (await import(
  '../src/app/api/chat/contacts/route.ts'
)) as typeof import('../src/app/api/chat/contacts/route.ts');
const reportsRoute = (await import(
  '../src/app/api/chat/reports/route.ts'
)) as typeof import('../src/app/api/chat/reports/route.ts');

const FORBIDDEN_PII_KEYS = new Set([
  'email',
  'emailVerified',
  'passwordHash',
  'password_hash',
  'totpSecret',
  'totp_secret',
  'googleSub',
  'google_sub',
  'phone',
  'deviceId',
  'sessionToken',
]);

function assertNoPrivateDataLeaked(value: unknown, trail = 'root'): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertNoPrivateDataLeaked(item, `${trail}[${idx}]`));
    return;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    assert.equal(
      FORBIDDEN_PII_KEYS.has(k),
      false,
      `Forbidden private key "${k}" leaked at ${trail}.${k}`
    );
    if (k === 'isBlockingMe') {
      assert.equal(
        v,
        false,
        `Block state oracle: isBlockingMe must never be true in external JSON (${trail})`
      );
    }
    if (typeof v === 'string') {
      assert.equal(
        v.includes('@private.test'),
        false,
        `Private email string leaked at ${trail}.${k}: ${v}`
      );
    }
    assertNoPrivateDataLeaked(v, `${trail}.${k}`);
  }
}

function makeApiReq(
  method: string,
  urlPath: string,
  opts?: { cookie?: string; body?: unknown; extraHeaders?: Record<string, string> }
) {
  const headers = new Headers({
    origin: 'http://localhost:3000',
    host: 'localhost:3000',
    'sec-fetch-site': 'same-origin',
    ...(opts?.body !== undefined ? { 'content-type': 'application/json' } : {}),
    ...(opts?.cookie ? { cookie: opts.cookie } : {}),
    ...(opts?.extraHeaders || {}),
  });
  return new NextRequest(`http://localhost:3000${urlPath}`, {
    method,
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

function createSqliteD1Shim(sqlite: DatabaseSync): D1Database {
  function wrapStatement(query: string, bound: unknown[] = []): D1PreparedStatement {
    return {
      bind(...values: unknown[]) {
        return wrapStatement(query, values);
      },
      async all<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(query);
        const rows = stmt.all(...(bound as never[])) as T[];
        return { results: rows };
      },
      async first<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(query);
        const row = stmt.get(...(bound as never[])) as T | undefined;
        return row ?? null;
      },
      async run() {
        const stmt = sqlite.prepare(query);
        const info = stmt.run(...(bound as never[])) as { changes?: number | bigint };
        return { success: true, meta: { changes: Number(info.changes ?? 0) } };
      },
    };
  }
  let batchQueue: Promise<unknown> = Promise.resolve();
  return {
    prepare(query: string) {
      return wrapStatement(query);
    },
    batch<T = unknown>(statements: D1PreparedStatement[]) {
      const next = batchQueue.then(async () => {
        const results: T[] = [];
        sqlite.exec('BEGIN');
        try {
          for (const s of statements) {
            results.push((await s.run()) as T);
          }
          sqlite.exec('COMMIT');
          return results;
        } catch (err) {
          try {
            sqlite.exec('ROLLBACK');
          } catch {
            // ignore
          }
          throw err;
        }
      });
      batchQueue = next.catch(() => {});
      return next;
    },
  };
}

const dummyCtx: ExecutionContext = {
  waitUntil() {
    // no-op
  },
};

describe('Chat Friends & Privacy Security Suite (Next.js API Routes + Cloudflare D1 Worker)', () => {
  let tmpDir = '';
  const prevEnv: Record<string, string | undefined> = {};

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-chat-friends-suite-'));
    for (const k of [
      'WORDNEST_AUTH_MODE',
      'WORDNEST_AUTH_DB_PATH',
      'WORDNEST_TEACHER_DB_PATH',
      'WORDNEST_CHAT_DB_PATH',
      'WORDNEST_DATA_DIR',
    ]) {
      prevEnv[k] = process.env[k];
    }
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    process.env.WORDNEST_DATA_DIR = tmpDir;
    process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
    process.env.WORDNEST_TEACHER_DB_PATH = path.join(tmpDir, 'teacher.json');
    process.env.WORDNEST_CHAT_DB_PATH = path.join(tmpDir, 'chat.json');
    authDb.invalidateLocalAuthDbCache();
    rateLimit.resetApiRateLimitStoreForTests();
  });

  after(() => {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    authDb.invalidateLocalAuthDbCache();
    rateLimit.resetApiRateLimitStoreForTests();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('1. Handle validation & sanitization reject emails/wildcards and format handles cleanly', () => {
    assert.equal(formatWordNestHandle('  @Minh_Anh  '), '@minh_anh');
    assert.deepEqual(normalizeFriendHandleQuery('minh.anh-01'), {
      ok: true,
      username: 'minh.anh-01',
    });
    assert.deepEqual(normalizeFriendHandleQuery('@MinhAnh'), { ok: true, username: 'minhanh' });
    assert.deepEqual(normalizeFriendHandleQuery('WN-MinhAnh'), { ok: true, username: 'minhanh' });

    // Email formats (including leading-@ email trick) MUST be rejected with email privacy guidance
    const email1 = normalizeFriendHandleQuery('alice@private.test');
    assert.equal(email1.ok, false);
    if (!email1.ok) assert.match(email1.error, /email/i);

    const email2 = normalizeFriendHandleQuery('@alice@private.test');
    assert.equal(email2.ok, false);
    if (!email2.ok) assert.match(email2.error, /email/i);

    // Wildcards & prefix patterns rejected
    for (const bad of ['', '  ', 'ab', 'alice*', 'alice%', 'alice?', 'a b c', 'x'.repeat(33)]) {
      assert.equal(normalizeFriendHandleQuery(bad).ok, false, `Expected reject for "${bad}"`);
    }

    // Note sanitization strips control chars, normalizes CR, and enforces max length
    const sanitized = sanitizeFriendRequestNote(`  Chào\u0000 bạn!\r\nCùng học\rnhé! ${'a'.repeat(300)}`);
    assert.equal(sanitized.length, CHAT_LIMITS.MAX_FRIEND_NOTE_LENGTH);
    assert.equal(sanitized.includes('\u0000'), false);
    assert.equal(sanitized.includes('\r'), false);
  });

  it('2-6. Next.js API Routes: full lifecycle, strict messaging gates, unfriend, block, anti-spoofing, outsider isolation, spam caps & rate limits', async () => {
    await authDb.ensureLocalSessionSecretLoaded();
    const mkUser = async (
      username: string,
      displayName: string,
      role: 'admin' | 'teacher' | 'learner',
      email?: string
    ) => {
      const rec = await authDb.dbCreateUser({
        username,
        displayName,
        password: 'StrongPassword#123',
        role,
        actor: 'test',
        email,
      });
      const token = authDb.createSessionToken(rec);
      return { rec, user: authDb.toPublicUser(rec), cookie: `${SESSION_COOKIE_NAME}=${token}` };
    };

    const admin = await mkUser('adm_support', 'Admin Hỗ Trợ', 'admin', 'admin@private.test');
    const teacher = await mkUser('gv_mai', 'Cô Mai', 'teacher', 'mai@private.test');
    const userA = await mkUser('hocvien_a', 'An Tự Học', 'learner', 'an@private.test');
    const userB = await mkUser('hocvien_b', 'Bình Tự Học', 'learner', 'binh@private.test');
    const userC = await mkUser('hocvien_c', 'Chi Người Ngoài', 'learner', 'chi@private.test');
    const classmate = await mkUser('hocvien_lop', 'Dũng Cùng Lớp', 'learner', 'dung@private.test');

    // Create a shared class for userA and classmate (NOT userB or userC)
    const cls = await teacherDb.createTeacherClassroom({
      ownerUserId: teacher.user.id,
      ownerName: teacher.user.displayName,
      name: 'TOEIC 750 K1',
      clubName: 'CLB WordNest',
      seatLimit: 20,
    });
    await teacherDb.joinClassByCode({
      joinCode: cls.joinCode,
      userId: userA.user.id,
      username: userA.user.username,
      displayName: userA.user.displayName,
    });
    await teacherDb.joinClassByCode({
      joinCode: cls.joinCode,
      userId: classmate.user.id,
      username: classmate.user.username,
      displayName: classmate.user.displayName,
    });

    // ═══ Unauthenticated calls rejected (401) ═══
    assert.equal(
      (await friendsLookupRoute.GET(makeApiReq('GET', '/api/chat/friends/lookup?handle=hocvien_b'))).status,
      401
    );
    assert.equal(
      (await friendsRoute.GET(makeApiReq('GET', '/api/chat/friends'))).status,
      401
    );

    // ═══ Exact username lookup & zero PII leaks ═══
    // Email lookup rejected with 400
    const emailLookup = await friendsLookupRoute.GET(
      makeApiReq('GET', '/api/chat/friends/lookup?handle=binh%40private.test', { cookie: userA.cookie })
    );
    assert.equal(emailLookup.status, 400);

    // Self-lookup returns found: false
    const selfLookup = await (
      await friendsLookupRoute.GET(
        makeApiReq('GET', '/api/chat/friends/lookup?handle=%40hocvien_a', { cookie: userA.cookie })
      )
    ).json();
    assert.equal(selfLookup.found, false);

    // Exact handle lookup returns public fields only (no email/PII)
    const okLookup = await (
      await friendsLookupRoute.GET(
        makeApiReq('GET', '/api/chat/friends/lookup?handle=%40hocvien_b', { cookie: userA.cookie })
      )
    ).json();
    assert.equal(okLookup.found, true);
    assert.equal(okLookup.user.username, 'hocvien_b');
    assert.equal(okLookup.user.relation, 'none');
    assert.equal(okLookup.user.canChatNow, false);
    assertNoPrivateDataLeaked(okLookup, 'lookup');

    // ═══ Strict Messaging Gate: CANNOT message before friendship ═══
    const preDm = await conversationsRoute.POST(
      makeApiReq('POST', '/api/chat/conversations', {
        cookie: userA.cookie,
        body: { targetUserId: userB.user.id },
      })
    );
    assert.equal(preDm.status, 403);

    // Existing Admin Support & Shared-Class chat STILL work without friend requests
    const supConvRes = await conversationsRoute.POST(
      makeApiReq('POST', '/api/chat/conversations', {
        cookie: userA.cookie,
        body: { support: true },
      })
    );
    assert.equal(supConvRes.status, 201);
    const classDmRes = await conversationsRoute.POST(
      makeApiReq('POST', '/api/chat/conversations', {
        cookie: userA.cookie,
        body: { targetUserId: classmate.user.id },
      })
    );
    assert.equal(classDmRes.status, 201);

    // ═══ Anti-spoofing: spoofed userId/requesterId/senderId in body/query are IGNORED ═══
    const spoofedInviteRes = await friendsRequestsRoute.POST(
      makeApiReq('POST', `/api/chat/friends/requests?userId=${userC.user.id}&requesterId=${userC.user.id}`, {
        cookie: userA.cookie,
        body: {
          handle: '@hocvien_b',
          note: 'Cùng học TOEIC nhé!',
          userId: userC.user.id,
          requesterId: userC.user.id,
          senderId: userC.user.id,
          actorId: userC.user.id,
        },
      })
    );
    assert.equal(spoofedInviteRes.status, 201);
    const spoofedInviteJson = await spoofedInviteRes.json();
    assert.equal(spoofedInviteJson.request.direction, 'outgoing');
    assert.equal(spoofedInviteJson.request.peer.id, userB.user.id);
    assertNoPrivateDataLeaked(spoofedInviteJson, 'send_invite');

    // Verify User B sees request FROM User A (NOT spoofed User C!), and User C sees nothing
    const bFriends1 = await (
      await friendsRoute.GET(makeApiReq('GET', '/api/chat/friends', { cookie: userB.cookie }))
    ).json();
    assert.equal(bFriends1.incomingCount, 1);
    assert.equal(bFriends1.incomingRequests[0].peer.id, userA.user.id);
    assertNoPrivateDataLeaked(bFriends1, 'bFriends1');

    // Summary polling returns pendingFriendRequests = 1 for B
    const bSummary = await (
      await conversationsRoute.GET(
        makeApiReq('GET', '/api/chat/conversations?summaryOnly=1', { cookie: userB.cookie })
      )
    ).json();
    assert.equal(bSummary.pendingFriendRequests, 1);

    const cFriends = await (
      await friendsRoute.GET(makeApiReq('GET', '/api/chat/friends', { cookie: userC.cookie }))
    ).json();
    assert.equal(cFriends.incomingRequests.length, 0);
    assert.equal(cFriends.outgoingRequests.length, 0);

    const req1Id = spoofedInviteJson.request.id as string;

    // ═══ Outsider (User C) CANNOT accept, decline, or cancel A->B's request (even with spoofed body) ═══
    for (const action of ['accept', 'decline', 'cancel'] as const) {
      const res = await friendsRequestByIdRoute.PATCH(
        makeApiReq('PATCH', `/api/chat/friends/requests/${req1Id}`, {
          cookie: userC.cookie,
          body: { action, userId: userB.user.id, addresseeId: userB.user.id, requesterId: userA.user.id },
        }),
        { params: Promise.resolve({ id: req1Id }) }
      );
      assert.equal(res.status, 403, `Outsider must get 403 on ${action}`);
    }

    // Still CANNOT chat while request is pending
    assert.equal(
      (
        await conversationsRoute.POST(
          makeApiReq('POST', '/api/chat/conversations', {
            cookie: userA.cookie,
            body: { targetUserId: userB.user.id },
          })
        )
      ).status,
      403
    );

    // ═══ Duplicate outgoing request deduplicates cleanly ═══
    const dupRes = await friendsRequestsRoute.POST(
      makeApiReq('POST', '/api/chat/friends/requests', {
        cookie: userA.cookie,
        body: { targetUserId: userB.user.id },
      })
    );
    assert.equal(dupRes.status, 200);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.deduplicated, true);
    assert.equal(dupJson.request.id, req1Id);

    // ═══ Full lifecycle: cancel -> resend -> decline -> resend -> accept + recentRequests history ═══
    const cancelRes = await friendsRequestByIdRoute.PATCH(
      makeApiReq('PATCH', `/api/chat/friends/requests/${req1Id}`, {
        cookie: userA.cookie,
        body: { action: 'cancel' },
      }),
      { params: Promise.resolve({ id: req1Id }) }
    );
    assert.equal(cancelRes.status, 200);
    assert.equal((await cancelRes.json()).status, 'cancelled');

    // Re-acting on already-cancelled request returns 409
    const acceptCancelled = await friendsRequestByIdRoute.PATCH(
      makeApiReq('PATCH', `/api/chat/friends/requests/${req1Id}`, {
        cookie: userB.cookie,
        body: { action: 'accept' },
      }),
      { params: Promise.resolve({ id: req1Id }) }
    );
    assert.equal(acceptCancelled.status, 409);

    // Re-send & decline
    const send2 = await (
      await friendsRequestsRoute.POST(
        makeApiReq('POST', '/api/chat/friends/requests', {
          cookie: userA.cookie,
          body: { targetUserId: userB.user.id },
        })
      )
    ).json();
    const declineRes = await friendsRequestByIdRoute.PATCH(
      makeApiReq('PATCH', `/api/chat/friends/requests/${send2.request.id}`, {
        cookie: userB.cookie,
        body: { action: 'decline' },
      }),
      { params: Promise.resolve({ id: send2.request.id }) }
    );
    assert.equal(declineRes.status, 200);
    assert.equal((await declineRes.json()).status, 'declined');

    // After decline, still CANNOT open DM
    assert.equal(
      (
        await conversationsRoute.POST(
          makeApiReq('POST', '/api/chat/conversations', {
            cookie: userA.cookie,
            body: { targetUserId: userB.user.id },
          })
        )
      ).status,
      403
    );

    // Re-send & accept
    const send3 = await (
      await friendsRequestsRoute.POST(
        makeApiReq('POST', '/api/chat/friends/requests', {
          cookie: userA.cookie,
          body: { targetUserId: userB.user.id },
        })
      )
    ).json();
    const acceptRes = await friendsRequestByIdRoute.PATCH(
      makeApiReq('PATCH', `/api/chat/friends/requests/${send3.request.id}`, {
        cookie: userB.cookie,
        body: { action: 'accept' },
      }),
      { params: Promise.resolve({ id: send3.request.id }) }
    );
    assert.equal(acceptRes.status, 200);
    assert.equal((await acceptRes.json()).status, 'accepted');

    // Verify recentRequests exposes accepted, declined, AND cancelled statuses cleanly
    const aFriendsAfter = await (
      await friendsRoute.GET(makeApiReq('GET', '/api/chat/friends', { cookie: userA.cookie }))
    ).json();
    assertNoPrivateDataLeaked(aFriendsAfter, 'aFriendsAfter');
    assert.equal(aFriendsAfter.friends.length, 1);
    const recentStatuses = new Set(
      (aFriendsAfter.recentRequests as Array<{ status: string }>).map((r) => r.status)
    );
    assert.ok(recentStatuses.has('accepted'));
    assert.ok(recentStatuses.has('declined'));
    assert.ok(recentStatuses.has('cancelled'));

    // Contacts include accepted friend (no email leaked)
    const aContacts = await (
      await contactsRoute.GET(makeApiReq('GET', '/api/chat/contacts', { cookie: userA.cookie }))
    ).json();
    assertNoPrivateDataLeaked(aContacts, 'aContacts');
    assert.ok((aContacts.contacts as Array<{ id: string }>).some((c) => c.id === userB.user.id));

    // ═══ After acceptance: CAN open DM and send message (spoofed senderId ignored) ═══
    const dmRes = await conversationsRoute.POST(
      makeApiReq('POST', '/api/chat/conversations', {
        cookie: userA.cookie,
        body: { targetUserId: userB.user.id, userId: userC.user.id },
      })
    );
    assert.equal(dmRes.status, 201);
    const dmJson = await dmRes.json();
    assertNoPrivateDataLeaked(dmJson, 'dmCreate');
    assert.equal(dmJson.conversation.canSend, true);
    assert.equal(dmJson.conversation.peer.relationLabel, 'Bạn bè trên WordNest');
    const convId = dmJson.conversation.id as string;

    const msgRes = await messagesRoute.POST(
      makeApiReq('POST', `/api/chat/conversations/${convId}/messages`, {
        cookie: userA.cookie,
        body: { body: 'Xin chào Bình!', senderId: userC.user.id, userId: userC.user.id },
      }),
      { params: Promise.resolve({ id: convId }) }
    );
    assert.equal(msgRes.status, 201);
    const msgJson = await msgRes.json();
    assert.equal(msgJson.message.senderId, userA.user.id);
    assertNoPrivateDataLeaked(msgJson, 'msgSend');

    // Outsider User C cannot read, send, mark-read, or report in A-B DM
    assert.equal(
      (
        await messagesRoute.GET(
          makeApiReq('GET', `/api/chat/conversations/${convId}/messages`, { cookie: userC.cookie }),
          { params: Promise.resolve({ id: convId }) }
        )
      ).status,
      403
    );
    assert.equal(
      (
        await messagesRoute.POST(
          makeApiReq('POST', `/api/chat/conversations/${convId}/messages`, {
            cookie: userC.cookie,
            body: { body: 'Sneak in' },
          }),
          { params: Promise.resolve({ id: convId }) }
        )
      ).status,
      403
    );
    assert.equal(
      (
        await readRoute.POST(
          makeApiReq('POST', `/api/chat/conversations/${convId}/read`, {
            cookie: userC.cookie,
            body: {},
          }),
          { params: Promise.resolve({ id: convId }) }
        )
      ).status,
      403
    );
    assert.equal(
      (
        await reportsRoute.POST(
          makeApiReq('POST', '/api/chat/reports', {
            cookie: userC.cookie,
            body: { targetUserId: userA.user.id, conversationId: convId, reason: 'spam' },
          })
        )
      ).status,
      403
    );

    // ═══ Unfriend blocks future sends & POST /conversations while preserving read-only history ═══
    const unfriendRes = await friendsRoute.DELETE(
      makeApiReq('DELETE', '/api/chat/friends', {
        cookie: userA.cookie,
        body: { targetUserId: userB.user.id },
      })
    );
    assert.equal(unfriendRes.status, 200);

    // Both A and B get canSend: false & cannotSendReason, and POST /messages + POST /conversations -> 403
    for (const actor of [userA, userB]) {
      const histRes = await messagesRoute.GET(
        makeApiReq('GET', `/api/chat/conversations/${convId}/messages`, { cookie: actor.cookie }),
        { params: Promise.resolve({ id: convId }) }
      );
      assert.equal(histRes.status, 200);
      const histJson = await histRes.json();
      assert.equal(histJson.messages.length, 1);
      assert.equal(histJson.conversation.canSend, false);
      assert.ok(histJson.conversation.cannotSendReason);
      assertNoPrivateDataLeaked(histJson, 'historyAfterUnfriend');

      assert.equal(
        (
          await messagesRoute.POST(
            makeApiReq('POST', `/api/chat/conversations/${convId}/messages`, {
              cookie: actor.cookie,
              body: { body: 'Post after unfriend' },
            }),
            { params: Promise.resolve({ id: convId }) }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await conversationsRoute.POST(
            makeApiReq('POST', '/api/chat/conversations', {
              cookie: actor.cookie,
              body: { targetUserId: actor === userA ? userB.user.id : userA.user.id },
            })
          )
        ).status,
        403
      );
    }

    // ═══ Anti-harassment cooldown after 3 declines in 24h ═══
    rateLimit.resetApiRateLimitStoreForTests();
    for (let i = 0; i < CHAT_LIMITS.MAX_DECLINED_REQUESTS_PER_PAIR_24H; i += 1) {
      const inv = await friendsRequestsRoute.POST(
        makeApiReq('POST', '/api/chat/friends/requests', {
          cookie: userC.cookie,
          body: { targetUserId: userB.user.id },
        })
      );
      assert.equal(inv.status, 201);
      const invJson = await inv.json();
      const dec = await friendsRequestByIdRoute.PATCH(
        makeApiReq('PATCH', `/api/chat/friends/requests/${invJson.request.id}`, {
          cookie: userB.cookie,
          body: { action: 'decline' },
        }),
        { params: Promise.resolve({ id: invJson.request.id }) }
      );
      assert.equal(dec.status, 200);
    }
    // 4th attempt from User C to User B within 24h is throttled with 429!
    const throttledInvite = await friendsRequestsRoute.POST(
      makeApiReq('POST', '/api/chat/friends/requests', {
        cookie: userC.cookie,
        body: { targetUserId: userB.user.id },
      })
    );
    assert.equal(throttledInvite.status, 429);

    // User B CAN block User C after declining C's incoming requests!
    const blockAfterDecline = await blocksRoute.POST(
      makeApiReq('POST', '/api/chat/blocks', {
        cookie: userB.cookie,
        body: { targetUserId: userC.user.id },
      })
    );
    assert.equal(blockAfterDecline.status, 200);

    // User C cannot block an unrelated user (classmate) -> 403
    assert.equal(
      (
        await blocksRoute.POST(
          makeApiReq('POST', '/api/chat/blocks', {
            cookie: userC.cookie,
            body: { targetUserId: classmate.user.id },
          })
        )
      ).status,
      403
    );

    // Anti-enumeration oracle check: blocked invite vs nonexistent handle produce identical 403 + message
    rateLimit.resetApiRateLimitStoreForTests();
    const blockedInv = await friendsRequestsRoute.POST(
      makeApiReq('POST', '/api/chat/friends/requests', {
        cookie: userC.cookie,
        body: { handle: '@hocvien_b' },
      })
    );
    const missingInv = await friendsRequestsRoute.POST(
      makeApiReq('POST', '/api/chat/friends/requests', {
        cookie: userC.cookie,
        body: { handle: '@khong_ton_tai_xyz' },
      })
    );
    assert.equal(blockedInv.status, 403);
    assert.equal(missingInv.status, 403);
    assert.equal((await blockedInv.json()).error, (await missingInv.json()).error);

    // ═══ Blocking active friend ends friendship, cancels pending, hides from lookup & recentRequests, and stays unfriended after unblock ═══
    rateLimit.resetApiRateLimitStoreForTests();
    // Mutual invite between A and B -> auto-accepts
    const mutA = await friendsRequestsRoute.POST(
      makeApiReq('POST', '/api/chat/friends/requests', {
        cookie: userA.cookie,
        body: { targetUserId: userB.user.id },
      })
    );
    assert.equal(mutA.status, 201);
    const mutB = await friendsRequestsRoute.POST(
      makeApiReq('POST', '/api/chat/friends/requests', {
        cookie: userB.cookie,
        body: { targetUserId: userA.user.id },
      })
    );
    assert.equal(mutB.status, 200);
    assert.equal((await mutB.json()).autoAccepted, true);

    // Now B blocks A -> friendship cleared, A cannot lookup B, A's conversation hides isBlockingMe & sets canSend=false
    assert.equal(
      (
        await blocksRoute.POST(
          makeApiReq('POST', '/api/chat/blocks', {
            cookie: userB.cookie,
            body: { targetUserId: userA.user.id },
          })
        )
      ).status,
      200
    );
    const aConvWhenBlocked = await (
      await messagesRoute.GET(
        makeApiReq('GET', `/api/chat/conversations/${convId}/messages`, { cookie: userA.cookie }),
        { params: Promise.resolve({ id: convId }) }
      )
    ).json();
    assert.equal(aConvWhenBlocked.conversation.canSend, false);
    assert.equal(aConvWhenBlocked.conversation.isBlockingMe, false);
    assertNoPrivateDataLeaked(aConvWhenBlocked, 'aConvWhenBlocked');

    const aFriendsWhenBlocked = await (
      await friendsRoute.GET(makeApiReq('GET', '/api/chat/friends', { cookie: userA.cookie }))
    ).json();
    assert.equal(aFriendsWhenBlocked.friends.length, 0);
    assert.equal(
      (aFriendsWhenBlocked.recentRequests as Array<{ peer: { id: string } }>).some(
        (r) => r.peer.id === userB.user.id
      ),
      false
    );

    // Unblock: A & B are STILL not friends so cannot send until re-friended
    assert.equal(
      (
        await blocksRoute.DELETE(
          makeApiReq('DELETE', '/api/chat/blocks', {
            cookie: userB.cookie,
            body: { targetUserId: userA.user.id },
          })
        )
      ).status,
      200
    );
    assert.equal(
      (
        await messagesRoute.POST(
          makeApiReq('POST', `/api/chat/conversations/${convId}/messages`, {
            cookie: userA.cookie,
            body: { body: 'Still unfriended after unblock' },
          }),
          { params: Promise.resolve({ id: convId }) }
        )
      ).status,
      403
    );

    // ═══ Outgoing pending cap (30 max -> 31st returns 429) ═══
    const spammer = await mkUser('spammer_cap', 'Spammer Cap', 'learner');
    for (let i = 0; i < CHAT_LIMITS.MAX_PENDING_OUTGOING_REQUESTS; i += 1) {
      rateLimit.resetApiRateLimitStoreForTests();
      const target = await mkUser(`target_cap_${i}`, `Target ${i}`, 'learner');
      const r = await friendsRequestsRoute.POST(
        makeApiReq('POST', '/api/chat/friends/requests', {
          cookie: spammer.cookie,
          body: { targetUserId: target.user.id },
        })
      );
      assert.equal(r.status, 201);
    }
    rateLimit.resetApiRateLimitStoreForTests();
    const extraTarget = await mkUser('target_cap_extra', 'Extra Target', 'learner');
    const overCapRes = await friendsRequestsRoute.POST(
      makeApiReq('POST', '/api/chat/friends/requests', {
        cookie: spammer.cookie,
        body: { targetUserId: extraTarget.user.id },
      })
    );
    assert.equal(overCapRes.status, 429);

    // ═══ API Route Rate Limits (lookup + request) return 429 with Retry-After ═══
    rateLimit.resetApiRateLimitStoreForTests();
    let hitLookup429 = false;
    for (let i = 0; i < 18; i += 1) {
      const r = await friendsLookupRoute.GET(
        makeApiReq('GET', '/api/chat/friends/lookup?handle=nobody_lookup_check', {
          cookie: admin.cookie,
        })
      );
      if (r.status === 429) {
        assert.ok(r.headers.get('retry-after'));
        hitLookup429 = true;
        break;
      }
    }
    assert.equal(hitLookup429, true);

    let hitReq429 = false;
    for (let i = 0; i < 12; i += 1) {
      const r = await friendsRequestsRoute.POST(
        makeApiReq('POST', '/api/chat/friends/requests', {
          cookie: admin.cookie,
          body: { handle: `nonexistent_rl_${i}` },
        })
      );
      if (r.status === 429) {
        assert.ok(r.headers.get('retry-after'));
        hitReq429 = true;
        break;
      }
    }
    assert.equal(hitReq429, true);
  });

  it('7. Cloudflare D1 Worker (/public/chat/* Bearer JWT + /api/chat/*): anti-spoofing, TOCTOU guard, decline cooldown, recentRequests, unfriend & block parity', async () => {
    const sqlite = new DatabaseSync(':memory:');
    try {
      sqlite.exec(fs.readFileSync(SCHEMA_SQL_PATH, 'utf8'));
      const now = new Date().toISOString();
      const workerSecret = 'test-worker-secret-friends-full-suite-2026';

      const pwHash = await hashPasswordPbkdf2('StrongPassword#123', 10_000);
      const pv = await computePasswordVersionAsync(pwHash);

      const ins = sqlite.prepare(
        `INSERT INTO users (id, username, display_name, email, role, password_hash, disabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
      );
      ins.run('u_a', 'd1_alice', 'Alice D1', 'alice@private.test', 'learner', pwHash, now, now);
      ins.run('u_b', 'd1_bob', 'Bob D1', 'bob@private.test', 'learner', pwHash, now, now);
      ins.run('u_c', 'd1_charlie', 'Charlie D1', 'charlie@private.test', 'learner', pwHash, now, now);

      const env: Env = { DB: createSqliteD1Shim(sqlite), WORKER_SECRET: workerSecret };

      const makeBearer = (uid: string, u: string) =>
        signScopedPayload(
          { uid, u, role: 'learner', exp: Date.now() + 3600_000, pv },
          env
        );

      const tokA = await makeBearer('u_a', 'd1_alice');
      const tokB = await makeBearer('u_b', 'd1_bob');
      const tokC = await makeBearer('u_c', 'd1_charlie');

      const callPublic = (
        method: string,
        subPath: string,
        bearer: string,
        body?: unknown,
        extraHeaders?: Record<string, string>
      ) =>
        worker.fetch(
          new Request(`https://worker.test/public/chat${subPath}`, {
            method,
            headers: {
              Authorization: `Bearer ${bearer}`,
              ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
              ...(extraHeaders || {}),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
          }),
          env,
          dummyCtx
        );

      // 1. /api/chat/* rejects query-only actorUserId without X-WordNest-Actor-User-Id header
      const queryActorReject = await worker.fetch(
        new Request('https://worker.test/api/chat/friends?actorUserId=u_a', {
          method: 'GET',
          headers: { 'X-WordNest-Worker-Secret': workerSecret },
        }),
        env,
        dummyCtx
      );
      assert.equal(queryActorReject.status, 400);

      // 2. /public/chat/* ignores spoofed X-WordNest-Actor-User-Id header AND spoofed body/query IDs
      const sendRes = await callPublic(
        'POST',
        '/friends/requests?userId=u_c&actorUserId=u_c',
        tokA,
        {
          handle: '@d1_bob',
          note: 'Hello from D1!',
          userId: 'u_c',
          requesterId: 'u_c',
          actorId: 'u_c',
        },
        { 'X-WordNest-Actor-User-Id': 'u_c' }
      );
      assert.equal(sendRes.status, 201);
      const sendJson = await sendRes.json();
      const reqId = sendJson.request.id as string;
      assertNoPrivateDataLeaked(sendJson, 'd1.send');

      // Verify B received request from u_a (NOT spoofed u_c)
      const bOverview = await (await callPublic('GET', '/friends', tokB)).json();
      assert.equal(bOverview.incomingRequests.length, 1);
      assert.equal(bOverview.incomingRequests[0].peer.id, 'u_a');
      assertNoPrivateDataLeaked(bOverview, 'd1.bOverview');

      // Outsider C cannot accept/decline/cancel A->B's request
      assert.equal(
        (await callPublic('PATCH', `/friends/requests/${reqId}`, tokC, { action: 'accept' })).status,
        403
      );

      // 3. TOCTOU guard: A cancels request -> B tries to accept -> 409 & NO friendship row created
      assert.equal(
        (await callPublic('PATCH', `/friends/requests/${reqId}`, tokA, { action: 'cancel' })).status,
        200
      );
      assert.equal(
        (await callPublic('PATCH', `/friends/requests/${reqId}`, tokB, { action: 'accept' })).status,
        409
      );
      const fRow = sqlite
        .prepare('SELECT COUNT(*) AS cnt FROM chat_friendships')
        .get() as { cnt: number };
      assert.equal(fRow.cnt, 0);

      // 4. Send again -> B accepts -> DM works -> unfriend -> DM send & re-open blocked (403)
      const req2 = await (
        await callPublic('POST', '/friends/requests', tokA, { targetUserId: 'u_b' })
      ).json();
      assert.equal(
        (await callPublic('PATCH', `/friends/requests/${req2.request.id}`, tokB, { action: 'accept' })).status,
        200
      );

      // recentRequests includes both accepted and cancelled
      const aOverviewAfter = await (await callPublic('GET', '/friends', tokA)).json();
      assertNoPrivateDataLeaked(aOverviewAfter, 'd1.aOverviewAfter');
      const d1Statuses = new Set(
        (aOverviewAfter.recentRequests as Array<{ status: string }>).map((r) => r.status)
      );
      assert.ok(d1Statuses.has('accepted'));
      assert.ok(d1Statuses.has('cancelled'));

      const dmCreate = await callPublic('POST', '/conversations', tokA, { targetUserId: 'u_b' });
      assert.equal(dmCreate.status, 201);
      const convId = ((await dmCreate.json()) as { conversation: { id: string } }).conversation.id;

      const msg1 = await callPublic('POST', `/conversations/${convId}/messages`, tokA, {
        body: 'Hi Bob on D1!',
        senderId: 'u_c',
      });
      assert.equal(msg1.status, 201);
      assert.equal(((await msg1.json()) as { message: { senderId: string } }).message.senderId, 'u_a');

      // Unfriend -> cannot send or re-create conversation, history still readable with canSend=false
      assert.equal(
        (await callPublic('DELETE', '/friends', tokB, { targetUserId: 'u_a' })).status,
        200
      );
      const histAfterUnfriend = await (
        await callPublic('GET', `/conversations/${convId}/messages`, tokA)
      ).json();
      assert.equal(histAfterUnfriend.messages.length, 1);
      assert.equal(histAfterUnfriend.conversation.canSend, false);
      assertNoPrivateDataLeaked(histAfterUnfriend, 'd1.histAfterUnfriend');
      assert.equal(
        (
          await callPublic('POST', `/conversations/${convId}/messages`, tokA, {
            body: 'Blocked after unfriend',
          })
        ).status,
        403
      );
      assert.equal(
        (await callPublic('POST', '/conversations', tokA, { targetUserId: 'u_b' })).status,
        403
      );

      // 5. Anti-harassment 3-decline cooldown on D1 Worker
      for (let i = 0; i < CHAT_LIMITS.MAX_DECLINED_REQUESTS_PER_PAIR_24H; i += 1) {
        const inv = await callPublic('POST', '/friends/requests', tokC, { targetUserId: 'u_b' });
        assert.equal(inv.status, 201);
        const invId = ((await inv.json()) as { request: { id: string } }).request.id;
        assert.equal(
          (await callPublic('PATCH', `/friends/requests/${invId}`, tokB, { action: 'decline' })).status,
          200
        );
      }
      assert.equal(
        (await callPublic('POST', '/friends/requests', tokC, { targetUserId: 'u_b' })).status,
        429
      );

      // 6. Anti-enumeration on D1 Worker: blocked target vs nonexistent target both return 403 with identical error
      assert.equal(
        (await callPublic('POST', '/blocks', tokB, { targetUserId: 'u_c' })).status,
        200
      );
      const blkErrRes = await callPublic('POST', '/friends/requests', tokC, { handle: '@d1_bob' });
      const missErrRes = await callPublic('POST', '/friends/requests', tokC, {
        handle: '@d1_no_such_user',
      });
      assert.equal(blkErrRes.status, 403);
      assert.equal(missErrRes.status, 403);
      assert.equal((await blkErrRes.json()).error, (await missErrRes.json()).error);
    } finally {
      sqlite.close();
    }
  });
});
