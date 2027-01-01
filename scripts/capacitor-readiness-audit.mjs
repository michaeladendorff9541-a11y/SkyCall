#!/usr/bin/env node
/**
 * Read-only Capacitor/offline-first readiness audit.
 * Static checks are an inventory, not a substitute for native builds or device tests.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const read = path => {
  try { return readFileSync(join(process.cwd(), path), 'utf8'); }
  catch { return ''; }
};
const has = path => existsSync(join(process.cwd(), path));
const checks = [];
const add = (id, status, detail) => checks.push({ id, status, detail });

const pkgText = read('package.json');
let pkg = {};
try { pkg = JSON.parse(pkgText); } catch {}
const main = read('src/main.jsx');
const app = read('src/App.jsx');
const supabase = read('src/supabase.js');
const sw = read('public/sw.js');
const vite = read('vite.config.js');
const legacyGradle = read('android/app/build.gradle');
const legacyActivity = read('android/app/src/main/java/app/skycall/mobile/MainActivity.java');
const legacyConfig = read('android/app/src/main/java/app/skycall/mobile/SkyCallConfig.java');
const legacyManifest = read('android/app/src/main/AndroidManifest.xml');
const nativeGradle = read('capacitor/android/app/build.gradle');
const nativeActivity = read('capacitor/android/app/src/main/java/app/skycall/mobile/MainActivity.java');
const nativeManifest = read('capacitor/android/app/src/main/AndroidManifest.xml');
const iosProject = read('capacitor/ios/App/App.xcodeproj/project.pbxproj');
const iosApp = read('capacitor/ios/App/App/App.swift');
const iosPackage = read('capacitor/ios/App/CapApp-SPM/Package.swift');
const nativeIcon = read('capacitor/android/app/src/main/res/drawable/ic_launcher_foreground.xml');
let capConfig = {};
try { capConfig = JSON.parse(read('capacitor.config.json')); } catch {}

add('vite-build', pkg.scripts?.build === 'vite build' ? 'PASS' : 'REVIEW',
  'The existing Vite production build remains the web/PWA baseline.');
add('capacitor-core', pkg.dependencies?.['@capacitor/core'] ? 'PASS' : 'BLOCKER',
  'Capacitor runtime dependency is declared.');
add('capacitor-cli', pkg.devDependencies?.['@capacitor/cli'] ? 'PASS' : 'BLOCKER',
  'Capacitor CLI is declared as a development dependency.');
add('capacitor-platform-packages',
  pkg.dependencies?.['@capacitor/android'] && pkg.dependencies?.['@capacitor/ios'] ? 'PASS' : 'BLOCKER',
  'Android and iOS Capacitor platform packages are declared.');
add('capacitor-config',
  capConfig.appId === 'app.skycall.mobile' && capConfig.appName === 'SkyCall' &&
  capConfig.webDir === 'dist' && capConfig.android?.path === 'capacitor/android' &&
  capConfig.ios?.path === 'capacitor/ios' ? 'PASS' : 'BLOCKER',
  'Capacitor uses the existing app ID and isolated native project paths so the legacy Android project is preserved.');
add('native-local-bundle',
  capConfig.webDir === 'dist' && !capConfig.server?.url ? 'PASS' : 'BLOCKER',
  'Production native configuration points at the local dist bundle and does not set a remote server URL.');
add('native-android-project',
  has('capacitor/android/app/build.gradle') && /extends BridgeActivity/.test(nativeActivity) ? 'PASS' : 'BLOCKER',
  'A generated Android Capacitor project and BridgeActivity entry point are present.');
add('native-ios-project',
  has('capacitor/ios/App/App.xcodeproj/project.pbxproj') && /struct CapacitorApp: App/.test(iosApp) && /\.iOS\(\.v16\)/.test(iosPackage) ? 'PASS' : 'BLOCKER',
  'A generated iOS project uses Capacitor 9 SwiftUI startup and the iOS 16 deployment baseline.');
add('legacy-android-twa',
  /TrustedWebActivityIntentBuilder|CustomTabsClient/.test(legacyActivity) ? 'REVIEW' : 'CLEAR',
  'The original root android/ TWA project remains preserved until the new native release passes signing and device gates.');
add('legacy-remote-launch',
  /START_URL/.test(legacyActivity) && /https?:/.test(legacyConfig) ? 'REVIEW' : 'CLEAR',
  'The old TWA launcher still opens the hosted Worker; the new Capacitor project is locally bundled and is not yet the production release path.');
add('pwa-native-lifecycle',
  /Capacitor\.isNativePlatform\(\)/.test(main) &&
  /!Capacitor\.isNativePlatform\(\).*serviceWorker/.test(main) &&
  /Capacitor\.isNativePlatform\(\)/.test(app) ? 'PASS' : 'BLOCKER',
  'Native app mode is distinguished from PWA mode; service-worker registration and browser install prompts are skipped in native builds.');
add('offline-shell', /caches\.open|APP_SHELL/.test(sw) ? 'PARTIAL' : 'REVIEW',
  'The web service worker caches a limited shell; it is not a native offline data store.');
add('offline-data-layer', /IndexedDB|Dexie|localforage|idb\(/i.test(app + main) ? 'PRESENT' : 'BLOCKER',
  'A dedicated, account-scoped IndexedDB repository and schema migration layer is still required.');
add('sync-queue', /outbox|syncQueue|pendingMutations|retryQueue/i.test(app + supabase) ? 'PRESENT' : 'BLOCKER',
  'A durable, idempotent mutation outbox with conflict handling is still required before offline writes.');
add('supabase-client', /createClient/.test(supabase) ? 'REVIEW' : 'BLOCKER',
  'Supabase is configured from public Vite environment variables; native auth storage, expiry, logout and account switching still need explicit tests.');
add('service-worker-policy',
  /!Capacitor\.isNativePlatform\(\).*serviceWorker/.test(main) ? 'PASS' : 'REVIEW',
  'The shared entry point must not register the PWA service worker inside Capacitor.');
add('vite-base-path',
  pkg.scripts?.['build:native'] === 'vite build --base=/' && /GITHUB_ACTIONS|VITE_BASE_PATH/.test(vite) ? 'PASS' : 'REVIEW',
  'The native build has an explicit root base path while GitHub Pages retains its /SkyCall/ base.');
add('android-backup-policy',
  /allowBackup="false"/.test(nativeManifest) ? 'PASS' : 'BLOCKER',
  'The new native Android manifest must retain the existing no-backup privacy policy.');
add('android-versioning',
  /versionCode\s+ciVersionCode/.test(nativeGradle) && /ciVersionCode\s*=\s*200000\s*\+\s*ciBuildNumber/.test(nativeGradle) ? 'PASS' : 'BLOCKER',
  'The generated Android project still needs a monotonic CI version code before it can replace the current release path.');
add('android-release-signing',
  /signingConfigs\s*\{/.test(nativeGradle) && /ANDROID_KEYSTORE_PATH/.test(nativeGradle) && /signingConfig\s+signingConfigs\.release/.test(nativeGradle) ? 'PASS' : 'BLOCKER',
  'The new Android release build must use the existing signing identity without exposing keystore secrets.');
add('ios-build-versioning',
  /CURRENT_PROJECT_VERSION = 100001;/.test(iosProject) ? 'PASS' : 'BLOCKER',
  'The generated iOS project has a non-zero build-number baseline; release CI must override it with a monotonic build number.');
add('android-brand-icon',
  /M56,326L274,326/.test(nativeIcon) ? 'PASS' : 'REVIEW',
  'The new Android adaptive launcher icon should use the established SkyCall mark.');
add('ios-build-validation',
  has('capacitor/ios/App/App.xcodeproj/project.pbxproj') ? 'REVIEW' : 'BLOCKER',
  'The iOS project is generated, but an Xcode 27+ build and simulator/device checks remain outstanding.');
add('android-build-versioning-legacy',
  /ciBuildNumber/.test(legacyGradle) ? 'REVIEW' : 'PASS',
  'The old Android TWA project has CI-derived versioning; the new Capacitor project must preserve monotonic release numbers.');
add('android-allow-backup-legacy',
  /allowBackup="false"/.test(legacyManifest) ? 'PASS' : 'REVIEW',
  'The legacy Android release explicitly disables backup.');

const blockers = checks.filter(x => x.status === 'BLOCKER').length;
const reviews = checks.filter(x => x.status === 'REVIEW' || x.status === 'PARTIAL').length;
console.log('SkyCall Capacitor / offline-first readiness audit');
console.log('Read-only static checks; native build, security and device diagnostics are separate acceptance gates.\n');
for (const item of checks) console.log(`[${item.status}] ${item.id}: ${item.detail}`);
console.log(`\nSummary: ${checks.length} checks, ${blockers} blockers, ${reviews} review/partial items.`);
if (process.argv.includes('--strict') && blockers > 0) process.exitCode = 1;
