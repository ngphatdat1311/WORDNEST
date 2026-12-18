import fs from 'fs';
import path from 'path';

const root = process.cwd();
const standaloneDir = path.join(root, '.next', 'standalone');
const staticSrc = path.join(root, '.next', 'static');
const staticDst = path.join(standaloneDir, '.next', 'static');
const publicSrc = path.join(root, 'public');
const publicDst = path.join(standaloneDir, 'public');

if (!fs.existsSync(standaloneDir)) {
  console.error('Error: .next/standalone not found. Run "npm run build" first.');
  process.exit(1);
}

if (!fs.existsSync(staticSrc)) {
  console.error('Error: .next/static not found. Run "npm run build" first.');
  process.exit(1);
}

if (!fs.existsSync(publicSrc)) {
  console.error('Error: public/ directory not found.');
  process.exit(1);
}

// Clean stale static/public copies before copying fresh build outputs
fs.rmSync(staticDst, { recursive: true, force: true });
fs.cpSync(staticSrc, staticDst, { recursive: true, force: true });

fs.rmSync(publicDst, { recursive: true, force: true });
fs.cpSync(publicSrc, publicDst, { recursive: true, force: true });

// Strip any accidental local .env* files recursively from standalone output
function stripEnvFilesRecursive(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith('.env')) {
      fs.rmSync(full, { recursive: true, force: true });
    } else if (entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== '.next') {
      stripEnvFilesRecursive(full);
    }
  }
}
stripEnvFilesRecursive(standaloneDir);

// WordNest uses `images: { unoptimized: true }` and renders PDFs in the browser canvas,
// so native sharp/@img/@napi-rs binaries are never needed at runtime and break macOS Universal merges.
for (const unusedPkg of ['@img', 'sharp', '@napi-rs']) {
  const pkgPath = path.join(standaloneDir, 'node_modules', unusedPkg);
  if (fs.existsSync(pkgPath)) {
    fs.rmSync(pkgPath, { recursive: true, force: true });
  }
}

console.log('Prepared .next/standalone with static assets and public/ for Electron.');
