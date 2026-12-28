/**
 * Server-only compatibility facade for `custom-question-bank.server.ts`.
 * Client components MUST import ONLY from `@/lib/custom-question-bank-meta`
 * and assemble papers via `POST /api/custom-exam/assemble` (MR-02 / W2A-S3).
 */
export * from './custom-question-bank.server.ts';
