// Exports the web build stamped with a unique build id, so open tabs can tell a new deploy is live.
// The id is written to public/version.json (served at /version.json) and inlined into the bundle as
// EXPO_PUBLIC_WEB_BUILD_ID. See src/features/updates/webUpdates.web.ts.
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let sha = 'nogit';
try {
  sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
} catch {}
const buildId = `${sha}-${Date.now().toString(36)}`;

writeFileSync('public/version.json', `${JSON.stringify({ buildId })}\n`);
console.log(`Web build id: ${buildId}`);

const result = spawnSync('npx', ['expo', 'export', '--platform', 'web'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, EXPO_PUBLIC_WEB_BUILD_ID: buildId, DINERET_WEB_EXPORT: '1' },
});
if (result.status !== 0) process.exit(result.status ?? 1);

// Every script the page or another script loads must be in dist/. A file edited while Metro was
// exporting once left the entry pointing to a route chunk that was never written: the deployed
// site rendered a blank page. Refuse such a build before it can be deployed.
const JS_DIR = 'dist/_expo/static/js/web';
const sources = ['dist/index.html', ...readdirSync(JS_DIR).map((f) => join(JS_DIR, f))];
const missing = new Set();
for (const file of sources) {
  for (const [, path] of readFileSync(file, 'utf8').matchAll(/\/(_expo\/static\/js\/web\/[^"'\s)]+?\.js)\b/g)) {
    if (!existsSync(join('dist', path))) missing.add(path);
  }
}
if (missing.size > 0) {
  console.error(`\nBroken web build, scripts referenced but not exported:\n  ${[...missing].join('\n  ')}`);
  console.error('Was a file changed during the export? Run it again.');
  process.exit(1);
}
process.exit(0);
