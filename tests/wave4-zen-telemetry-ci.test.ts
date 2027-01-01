import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

test('Wave 4B-CI: .github/workflows/ci.yml enforces npm audit gate for production dependencies (high/critical)', () => {
  const ciPath = path.join(ROOT, '.github/workflows/ci.yml');
  const content = fs.readFileSync(ciPath, 'utf8');

  assert.match(
    content,
    /npm audit --omit=dev --audit-level=high/,
    'CI workflow must run `npm audit --omit=dev --audit-level=high` to block High/Critical production vulnerabilities'
  );
});

test('Wave 4B-FinOps: AdminTelemetryTab.tsx renders VND & USD estimated AI cost with safe fallbacks', () => {
  const tabPath = path.join(ROOT, 'src/components/admin/tabs/AdminTelemetryTab.tsx');
  const content = fs.readFileSync(tabPath, 'utf8');

  assert.match(
    content,
    /data-testid="admin-telemetry-cost-vnd"/,
    'AdminTelemetryTab must expose data-testid="admin-telemetry-cost-vnd"'
  );
  assert.match(content, /tokens\?\.today\?\.estimatedCostVnd/);
  assert.match(content, /tokens\?\.today\?\.estimatedCostUsd/);
  assert.match(content, /tokens\?\.last7Days\?\.estimatedCostVnd/);
  assert.match(content, /tokens\?\.allTime\?\.estimatedCostVnd/);
  assert.match(content, /ep\.estimatedCostVnd/);
  assert.match(content, /ep\.estimatedCostUsd/);
  assert.match(
    content,
    /Number\.isFinite\(value\)\s*\?\s*value\s*:\s*0/,
    'Cost formatters must safely fall back to 0 when legacy telemetry lacks cost fields'
  );
});

test('Wave 4B-Perf: ExamView.tsx safely preloads public /exams-latex/ files on hover/focus with session dedupe and never preloads locked exams', () => {
  const examViewPath = path.join(ROOT, 'src/components/ExamView.tsx');
  const content = fs.readFileSync(examViewPath, 'utf8');

  // 1. Module-level Set<string> dedupe + helper function
  assert.match(
    content,
    /const\s+preloadedLatexUrls\s*=\s*new\s+Set<string>\(\)/,
    'ExamView must maintain a module-level Set<string> to dedupe preloaded .tex URLs per session'
  );
  assert.match(
    content,
    /export\s+function\s+preloadExamLatex\(/,
    'ExamView must define module-level preloadExamLatex helper'
  );

  // 2. Strictly limited to public /exams-latex/ URLs (never /api/exam-pack-asset)
  assert.match(
    content,
    /!url\.startsWith\('\/exams-latex\/'\)/,
    'preloadExamLatex must strictly restrict preloading to /exams-latex/ URLs'
  );
  assert.match(
    content,
    /preloadedLatexUrls\.has\(url\)/,
    'preloadExamLatex must check Set before fetching to avoid duplicate requests'
  );
  assert.match(
    content,
    /preloadedLatexUrls\.add\(url\)/,
    'preloadExamLatex must record URL in Set once triggered'
  );

  // 3. Guarded by examAccess.allowed on both hover and focus
  assert.match(
    content,
    /onMouseEnter=\{\(\)\s*=>\s*\{\s*if\s*\(examAccess\.allowed\s*&&\s*paper\.latexUrl\)\s*\{\s*preloadExamLatex\(paper\.latexUrl\);/s,
    'Exam card onMouseEnter must check examAccess.allowed before preloading'
  );
  assert.match(
    content,
    /onFocus=\{\(\)\s*=>\s*\{\s*if\s*\(examAccess\.allowed\s*&&\s*paper\.latexUrl\)\s*\{\s*preloadExamLatex\(paper\.latexUrl\);/s,
    'Exam card onFocus must check examAccess.allowed before preloading'
  );
});
