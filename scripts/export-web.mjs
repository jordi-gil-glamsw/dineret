// Exports the web build stamped with a unique build id, so open tabs can tell a new deploy is live.
// The id is written to public/version.json (served at /version.json) and inlined into the bundle as
// EXPO_PUBLIC_WEB_BUILD_ID. See src/features/updates/webUpdates.web.ts.
import { execSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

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
  env: { ...process.env, EXPO_PUBLIC_WEB_BUILD_ID: buildId },
});
process.exit(result.status ?? 1);
