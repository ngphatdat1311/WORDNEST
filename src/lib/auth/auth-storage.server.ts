/**
 * WordNest Auth Storage — Backward-Compatible Barrel Facade
 *
 * Decomposed into focused, acyclic server modules:
 * - ./d1-client.server.ts            (D1 Worker HTTP client, Worker URL/mode config, bearer ALS, progress sizing)
 * - ./local-auth-db.server.ts        (Async JSON local auth DB, locking, at-rest secret encryption, D1 seeding)
 * - ./offline-auth.server.ts         (MR-14 offline auth continuity, C1/C4 sealer contract, grace resolution)
 * - ./cloud-gateway.server.ts        (Zero-secret Cloud Gateway login/2FA/me/progress/revocation client)
 * - ./distributed-rate-limit.server.ts (Login brute-force & distributed D1 rate limiters)
 */

export * from './d1-client.server.ts';
export * from './local-auth-db.server.ts';
export * from './offline-auth.server.ts';
export * from './cloud-gateway.server.ts';
export * from './distributed-rate-limit.server.ts';
