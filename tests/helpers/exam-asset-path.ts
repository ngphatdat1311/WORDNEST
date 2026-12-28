import fs from 'node:fs';
import path from 'node:path';

/** Resolves a catalog asset in either the public free tier or server-only paid tier. */
export function examAssetPath(root: string, relOrUrl: string): string {
  let rel = relOrUrl.replace(/^\/+/, '');
  if (rel.startsWith('api/exam-pack-asset?')) {
    const parsed = new URL(`/${rel}`, 'http://localhost');
    rel = parsed.searchParams.get('path') ?? '';
  }
  const candidates = [
    path.join(root, 'src/server-data/exam-assets', rel),
    path.join(root, 'public', rel),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0];
}
