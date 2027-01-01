const origin = process.env.SKYCALL_ANDROID_ORIGIN || 'https://skycall.michael-adendorff9541.workers.dev';
const base = new URL(origin);

if (base.protocol !== 'https:' || base.pathname !== '/' || base.search || base.hash) {
  throw new Error('SKYCALL_ANDROID_ORIGIN must be an HTTPS origin with no path, query, or fragment.');
}

async function get(path) {
  const url = new URL(path, base);
  const response = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  return { response, url };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const report = { origin: base.origin, checks: {} };

// The TWA host must serve the SPA from its own origin root.
{
  const { response } = await get('/');
  const html = await response.text();
  assert(response.status === 200, `Root returned HTTP ${response.status}`);
  assert((response.headers.get('content-type') || '').includes('text/html'), 'Root did not return HTML.');
  assert(/SkyCall/i.test(html), 'Root HTML does not identify SkyCall.');
  assert(/(?:src|href)=["'][^"']*assets\//i.test(html), 'Root HTML does not reference built root-relative assets.');
  report.checks.rootApp = 'pass';
}

// The web manifest must describe the expected installed-app experience.
let manifest;
{
  const { response, url } = await get('/manifest.webmanifest');
  assert(response.status === 200, `Manifest returned HTTP ${response.status}`);
  assert((response.headers.get('content-type') || '').includes('json'), 'Manifest response is not served as JSON.');
  manifest = await response.json();
  assert(manifest.name === 'SkyCall', 'Manifest name must be SkyCall.');
  assert(manifest.display === 'standalone', 'Manifest display must be standalone.');
  assert(manifest.orientation === 'portrait', 'Manifest orientation must be portrait.');
  assert(typeof manifest.start_url === 'string' && typeof manifest.scope === 'string', 'Manifest start_url and scope are required.');
  assert(Array.isArray(manifest.icons) && manifest.icons.length > 0, 'Manifest icons are required.');
  report.checks.webManifest = 'pass';
  const icon = manifest.icons.find(item => String(item.sizes || '').split(/\s+/).includes('512x512')) || manifest.icons[0];
  const iconUrl = new URL(icon.src, url);
  const iconResponse = await fetch(iconUrl, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  assert(iconResponse.status === 200, `Manifest icon returned HTTP ${iconResponse.status}`);
  const bytes = new Uint8Array(await iconResponse.arrayBuffer());
  assert(bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47, 'Manifest icon is not a valid PNG.');
  report.checks.launcherIcon = 'pass';
}

// A missing association is expected until a real release key exists.
// Never treat a placeholder or an empty association as a successful TWA verification.
{
  const { response } = await get('/.well-known/assetlinks.json');
  const contentType = response.headers.get('content-type') || '';
  if (response.status === 404 || contentType.includes('text/html')) {
    report.checks.digitalAssetLinks = response.status === 404
      ? 'not-published-yet (expected before release signing)'
      : 'not-published-yet (SPA fallback returned HTML; not a valid association)';
  } else {
    assert(response.status === 200, `Digital Asset Links returned unexpected HTTP ${response.status}`);
    assert(contentType.includes('json'), 'Digital Asset Links endpoint did not return JSON.');
    const links = await response.json();
    assert(Array.isArray(links) && links.length > 0, 'Digital Asset Links must be a non-empty JSON array.');
    const valid = links.some(item =>
      item?.relation?.includes('delegate_permission/common.handle_all_urls') &&
      item?.target?.namespace === 'android_app' &&
      typeof item?.target?.package_name === 'string' &&
      item.target.package_name.length > 0 &&
      Array.isArray(item?.target?.sha256_cert_fingerprints) &&
      item.target.sha256_cert_fingerprints.length > 0 &&
      item.target.sha256_cert_fingerprints.every(value => /^[A-F0-9:]{95}$/.test(value))
    );
    assert(valid, 'Digital Asset Links has no valid Android app association with SHA-256 certificate fingerprint.');
    report.checks.digitalAssetLinks = 'present-and-well-formed (must still be verified against the release APK)';
  }
}

console.log(JSON.stringify(report, null, 2));
