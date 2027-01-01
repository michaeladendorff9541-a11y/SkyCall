import fs from 'node:fs';

const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
const config = fs.readFileSync('android/app/src/main/java/app/skycall/mobile/SkyCallConfig.java', 'utf8');
const chat = fs.readFileSync('src/Chat.jsx', 'utf8');
const app = fs.readFileSync('src/App.jsx', 'utf8');
const main = fs.readFileSync('src/main.jsx', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const watchdog = fs.readFileSync('public/startup-watchdog.js', 'utf8');
const serviceWorker = fs.readFileSync('public/sw.js', 'utf8');
const webManifest = fs.readFileSync('public/manifest.webmanifest', 'utf8');
const assetLinks = fs.readFileSync('public/.well-known/assetlinks.json', 'utf8');
const launcher = fs.readFileSync('android/app/src/main/res/mipmap/ic_launcher.xml', 'utf8');
const adaptiveLauncher = fs.readFileSync('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', 'utf8');
const launcherForeground = fs.readFileSync('android/app/src/main/res/drawable/ic_launcher_foreground.xml', 'utf8');
const launcherMonochrome = fs.readFileSync('android/app/src/main/res/drawable/ic_launcher_monochrome.xml', 'utf8');
const launcherColors = fs.readFileSync('android/app/src/main/res/values/colors.xml', 'utf8');

const checks = [
  ['HTTPS-only launch URL', /https:\/\//.test(config) && !/http:\/\//.test(config)],
  ['Expected Cloudflare Worker origin root', /skycall\.michael-adendorff9541\.workers\.dev\//.test(config) && !/github\.io/.test(config)],
  ['No URL credentials or query parameters', !/https:\/\/[^"\s]*@|\?/.test(config)],
  ['Cleartext traffic disabled', /android:usesCleartextTraffic="false"/.test(manifest)],
  ['Android app backup disabled', /android:allowBackup="false"/.test(manifest)],
  ['Portrait orientation', /android:screenOrientation="portrait"/.test(manifest)],
  ['Internet permission declared', /android\.permission\.INTERNET/.test(manifest)],
  ['Expected package ID', /applicationId 'app\.skycall\.mobile'/.test(gradle)],
  ['Digital Asset Links matches the permanent release signing identity', assetLinks.includes('app.skycall.mobile') && assetLinks.includes('00:15:FF:27:09:6A:77:7F:E9:A2:E2:C1:DD:1C:BF:59:F9:CB:56:D9:51:7F:7F:4C:BC:B0:BD:8C:F4:C0:61:66')],
  ['Manifest label uses build variant placeholder', /android:label="\$\{appLabel\}"/.test(manifest)],
  ['Release build has a dedicated SkyCall label', /manifestPlaceholders = \[appLabel: 'SkyCall'\]/.test(gradle)],
  ['Release signing is supplied through environment only', /ANDROID_KEYSTORE_PASSWORD/.test(gradle) && /ANDROID_KEY_PASSWORD/.test(gradle)],
  ['No keystore or password committed in build configuration', !/storePassword\s+['"][^'"]+['"]|keyPassword\s+['"][^'"]+['"]/.test(gradle)],
  ['PWA declares the shared 512px app icon', (() => { try { const icons = JSON.parse(webManifest).icons || []; return icons.some(icon => icon.src === 'icons/icon-512.svg' && String(icon.sizes || '').split(/\s+/).includes('512x512') && icon.type === 'image/svg+xml'); } catch { return false; } })()],
  ['Legacy Android launcher uses the white and navy PWA mark', /#FFFFFF/.test(launcher) && /#15122F/.test(launcher) && /strokeLineCap="round"/.test(launcher)],
  ['Adaptive Android launcher uses the same foreground mark', /@drawable\/ic_launcher_foreground/.test(adaptiveLauncher) && /#15122F/.test(launcherForeground)],
  ['Adaptive Android launcher background is white', /#FFFFFF/.test(launcherColors)],
  ['Adaptive Android launcher includes a monochrome themed-icon layer', /<monochrome/.test(adaptiveLauncher) && /ic_launcher_monochrome/.test(adaptiveLauncher) && /#FFFFFFFF/.test(launcherMonochrome)],
  ['Adaptive Android artwork stays within the recommended safe zone', /android:scaleX="0\.80"/.test(launcherForeground) && /android:scaleY="0\.80"/.test(launcherForeground) && /android:scaleX="0\.80"/.test(launcherMonochrome) && /android:scaleY="0\.80"/.test(launcherMonochrome)],
  ['Auth startup has a finite recovery timeout', app.includes('}, 10000);') && app.includes('setNotice(\'Sign-in is taking longer than expected.')],
  ['Auth startup timeout is cleared on resolution and unmount', app.includes('clearTimeout(authBootTimeout)')],
  ['HTML includes a startup watchdog and alternate web entry', html.includes('startup-watchdog.js') && html.includes('github.io/SkyCall')],
  ['Startup watchdog displays recovery instead of a permanent splash', watchdog.includes('SKYCALL_STARTUP_TIMEOUT_MS') && watchdog.includes("couldn't start") && watchdog.includes('location.replace') && watchdog.includes('serviceWorker') && watchdog.includes('caches.keys')],
  ['Service worker precaches the startup watchdog', serviceWorker.includes('startup-watchdog.js')],
  ['Service worker only removes old SkyCall caches', serviceWorker.includes("key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME")],
  ['Service worker reads from its own versioned cache', serviceWorker.includes('const cached = cache ? await cache.match(request).catch(() => null) : null') && serviceWorker.includes('const fallback = cache ? await cache.match(APP_INDEX).catch(() => null) : null')],
  ['Startup recovery unregisters only this app scope', watchdog.includes("const appScope = new URL('./', window.location.href).href") && watchdog.includes('registration.scope === appScope')],
  ['Optional browser storage is guarded against access errors', app.includes('function readLocalSetting(key)') && app.includes('function writeLocalSetting(key, value)') && !app.slice(app.indexOf('export default function App()')).includes('localStorage.')],
  ['React entry point marks successful bootstrap', main.includes("dataset.skycallBooted = 'true'")],
  ['Chat privacy notice has dismissible state', /encryptionNoticeDismissed,setEncryptionNoticeDismissed\]\s*=\s*useState\(false\)/.test(chat)],
  ['Chat privacy notice is conditionally displayed', /!encryptionNoticeDismissed\s*&&\s*<div className="chat-security-warning"/.test(chat)],
  ['Chat privacy notice has an accessible close button', /onClick=\{\(\)\s*=>\s*setEncryptionNoticeDismissed\(true\)\}\s+aria-label="Close privacy and encryption notice"/.test(chat)],
];

let failed = false;
for (const [name, passed] of checks) {
  process.stdout.write(`${passed ? 'PASS' : 'FAIL'} ${name}\n`);
  if (!passed) failed = true;
}

if (failed) process.exit(1);
