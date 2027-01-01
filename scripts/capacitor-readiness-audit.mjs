#!/usr/bin/env node
/**
 * Read-only Capacitor/offline-first readiness audit.
 * This deliberately reports migration blockers; it does not modify project files.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const read = path => {
  try { return readFileSync(join(process.cwd(), path), 'utf8'); }
  catch { return ''; }
};
const checks = [];
const add = (id, status, detail) => checks.push({ id, status, detail });

const pkgText = read('package.json');
let pkg = {};
try { pkg = JSON.parse(pkgText); } catch {}
const main = read('src/main.jsx');
const app = read('src/App.jsx');
const supabase = read('src/supabase.js');
const sw = read('public/sw.js');
const gradle = read('android/app/build.gradle');
const activity = read('android/app/src/main/java/app/skycall/mobile/MainActivity.java');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const vite = read('vite.config.js');

add('vite-build', pkg.scripts?.build === 'vite build' ? 'PASS' : 'REVIEW',
  'Vite production build script is present and remains the web baseline.');
add('capacitor-dependency', pkg.dependencies?.['@capacitor/core'] ? 'PRESENT' : 'BLOCKER',
  'Capacitor core is not installed; native local packaging has not started.');
add('capacitor-cli', pkg.devDependencies?.['@capacitor/cli'] ? 'PRESENT' : 'BLOCKER',
  'Capacitor CLI is not installed.');
add('capacitor-android', pkg.dependencies?.['@capacitor/android'] ? 'PRESENT' : 'BLOCKER',
  'Capacitor Android platform is not installed.');
add('capacitor-ios', pkg.dependencies?.['@capacitor/ios'] ? 'PRESENT' : 'BLOCKER',
  'Capacitor iOS platform is not installed.');
add('android-twa', /TrustedWebActivityIntentBuilder|CustomTabsClient/.test(activity) ? 'BLOCKER' : 'CLEAR',
  'Android launcher currently uses Chrome Custom Tabs / Trusted Web Activity.');
add('remote-launch-url', /START_URL/.test(activity) && /https?:/.test(read('android/app/src/main/java/app/skycall/mobile/SkyCallConfig.java')) ? 'BLOCKER' : 'REVIEW',
  'Current Android wrapper is configured around a remote launch URL.');
add('local-web-assets', /webDir\s*:\s*['"]dist['"]/.test(read('capacitor.config.ts') + read('capacitor.config.json')) ? 'PRESENT' : 'BLOCKER',
  'No Capacitor config currently declares dist as the bundled web directory.');
add('offline-shell', /caches\.open|APP_SHELL/.test(sw) ? 'PARTIAL' : 'BLOCKER',
  'Service worker caches a limited shell; this does not package assets inside the APK.');
add('offline-data-layer', /IndexedDB|Dexie|localforage|idb\(/i.test(app + main) ? 'PRESENT' : 'BLOCKER',
  'No dedicated IndexedDB-backed offline data layer detected in app entry/components.');
add('sync-queue', /outbox|syncQueue|pendingMutations|retryQueue/i.test(app + supabase) ? 'PRESENT' : 'BLOCKER',
  'No explicit durable mutation outbox detected in primary app/data modules.');
add('supabase-client', /createClient/.test(supabase) ? 'PRESENT' : 'REVIEW',
  'Supabase client is configured from Vite environment variables; verify native runtime configuration and session persistence.');
add('service-worker-registration', /serviceWorker\.register/.test(main) ? 'PRESENT' : 'REVIEW',
  'Web service worker is registered by the shared entry point; native packaging needs an explicit platform policy.');
add('vite-base-path', /GITHUB_ACTIONS|VITE_BASE_PATH/.test(vite) ? 'REVIEW' : 'CLEAR',
  'Vite currently supports GitHub Pages base paths; native build must use root-relative packaged assets.');
add('android-allow-backup', /allowBackup="false"/.test(manifest) ? 'PASS' : 'REVIEW',
  'Android backup policy is explicitly disabled; reassess after adding local user data.');
add('android-build-versioning', /ciBuildNumber/.test(gradle) ? 'REVIEW' : 'PASS',
  'Android version code/name are CI-derived; release versioning must remain monotonic after migration.');

const blockers = checks.filter(x => x.status === 'BLOCKER').length;
const reviews = checks.filter(x => x.status === 'REVIEW' || x.status === 'PARTIAL').length;
console.log('SkyCall Capacitor / offline-first readiness audit');
console.log('Read-only static checks; not a substitute for builds, integration tests, or device tests.\n');
for (const item of checks) console.log(`[${item.status}] ${item.id}: ${item.detail}`);
console.log(`\nSummary: ${checks.length} checks, ${blockers} blockers, ${reviews} review/partial items.`);
if (process.argv.includes('--strict') && blockers > 0) process.exitCode = 1;
