import fs from 'node:fs';

const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
const config = fs.readFileSync('android/app/src/main/java/app/skycall/mobile/SkyCallConfig.java', 'utf8');
const chat = fs.readFileSync('src/Chat.jsx', 'utf8');

const checks = [
  ['HTTPS-only launch URL', /https:\/\//.test(config) && !/http:\/\//.test(config)],
  ['Expected Cloudflare Worker origin root', /skycall\.michael-adendorff9541\.workers\.dev\//.test(config) && !/github\.io/.test(config)],
  ['No URL credentials or query parameters', !/https:\/\/[^"\s]*@|\?/.test(config)],
  ['Cleartext traffic disabled', /android:usesCleartextTraffic="false"/.test(manifest)],
  ['Android app backup disabled', /android:allowBackup="false"/.test(manifest)],
  ['Portrait orientation', /android:screenOrientation="portrait"/.test(manifest)],
  ['Internet permission declared', /android\.permission\.INTERNET/.test(manifest)],
  ['Expected package ID', /applicationId 'app\.skycall\.mobile'/.test(gradle)],
  ['Manifest label uses build variant placeholder', /android:label="\$\{appLabel\}"/.test(manifest)],
  ['Release build has a dedicated SkyCall label', /manifestPlaceholders = \[appLabel: 'SkyCall'\]/.test(gradle)],
  ['Release signing is supplied through environment only', /ANDROID_KEYSTORE_PASSWORD/.test(gradle) && /ANDROID_KEY_PASSWORD/.test(gradle)],
  ['No keystore or password committed in build configuration', !/storePassword\s+['"][^'"]+['"]|keyPassword\s+['"][^'"]+['"]/.test(gradle)],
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
