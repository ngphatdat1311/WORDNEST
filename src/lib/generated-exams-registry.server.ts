/**
 * Server-only wrapper for GENERATED_EXAM_REGISTRY (MR-02 / W2A-S3).
 * Zero-dependency runtime guard — throws immediately if imported in a browser context.
 */
import {
  GENERATED_EXAM_REGISTRY,
  type GeneratedExamRegistryData,
} from './generated-exams-registry.ts';

function assertServerOnly(moduleName: string): void {
  if (typeof window !== 'undefined') {
    throw new Error(`[SECURITY] Server-only module "${moduleName}" cannot be executed in a browser environment.`);
  }
}

assertServerOnly('generated-exams-registry.server.ts');

export { GENERATED_EXAM_REGISTRY, type GeneratedExamRegistryData };
