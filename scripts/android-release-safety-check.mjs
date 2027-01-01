import fs from 'node:fs';

const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
const config = fs.readFileSync('android/app/src/main/java/app/skycall/mobile/SkyCallConfig.java', 'utf8');

const checks = [
  ['HTTPS-only launch URL', /https:\/\//.test(config) && !/http:\/\//.test(config)],
  ['Expected Cloudflare Worker origin root', /skycall\.michael-adendorff9541\.workers\.dev\//.test(config) && !/github\.io/.test(config)],
  ['No URL credentials or query parameters', !/https:\/\/[^"\s]*@|\?/.test(config)],
  ['Cleartext traffic disabled', /android:usesCleartextTraffic="false"/.test(manifest)],
  ['Android app backup disabled', /android:allowBackup="false"/.test(manifest)],
  ['Portrait orientation', /android:screenOrientation="portrait"/.test(manifest)],
  ['Internet permission declared', /android\.permission\.INTERNET/.test(manifest)],
  ['Expected package ID', /applicationId 'app\.skycall\.mobile'/.test(gradle)],
  ['Test build label is explicit', /android:label="SkyCall Test"/.test(manifest)],
  ['No permanent release signing config in test branch', !/signingConfig\s+signingConfigs\./.test(gradle)],
];

let failed = false;
for (const [name, passed] of checks) {
  process.stdout.write(`${passed ? 'PASS' : 'FAIL'} ${name}\n`);
  if (!passed) failed = true;
}

if (failed) process.exit(1);
