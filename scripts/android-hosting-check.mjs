import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const origin = process.env.SKYCALL_ANDROID_ORIGIN || 'https://skycall.michael-adendorff9541.workers.dev';
const base = new URL(origin);
const buildDir = process.env.SKYCALL_BUILD_DIR || 'dist';
const expectedAndroidFingerprint = '00:15:FF:27:09:6A:77:7F:E9:A2:E2:C1:DD:1C:BF:59:F9:CB:56:D9:51:7F:7F:4C:BC:B0:BD:8C:F4:C0:61:66';

if (base.protocol !== 'https:' || base.pathname !== '/' || base.search || base.hash) {
  throw new Error('SKYCALL_ANDROID_ORIGIN must be an HTTPS origin with no path, query, or fragment.');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function get(path) {
  const url = new URL(path, base);
  const response = await fetch(url, { redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(20000) });
  return { response, url };
}

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function getProductionAsset(path) {
  const isJavaScript = /\\.js(?:\\?|$)/i.test(path);
  const isCss = /\\.css(?:\\?|$)/i.test(path);
  const attempts = 7;
  let lastResult;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const result = await get(path);
    const contentType = result.response.headers.get('content-type') || '';
    const correctType = isJavaScript
      ? /javascript|ecmascript/i.test(contentType)
      : isCss ? contentType.includes('text/css') : true;

    if (result.response.status === 200 && correctType) return result;

    lastResult = {
      url: result.url.href,
      status: result.response.status,
      contentType: contentType || '(missing)',
    };
    await result.response.body?.cancel().catch(() => {});

    if (attempt < attempts - 1) {
      // Workers static assets can take a short moment to become visible at
      // every edge immediately after a deployment. Retry transient SPA
      // fallbacks, but still fail clearly if the asset never becomes ready.
      await wait(Math.min(250 * (2 ** attempt), 3000));
    }
  }

  throw new Error(
    `Production asset ${path} was not ready after ${attempts} checks: ` +
    `HTTP ${lastResult.status}, content type ${lastResult.contentType}, URL ${lastResult.url}`
  );
}

function assertJavaScriptBody(body, label) {
  assert(typeof body === 'string' && body.trim().length > 0, label + ' is empty.');
  assert(!/^\s*(?:<!doctype\s+html|<html)\b/i.test(body), label + ' returned HTML instead of JavaScript.');
}

function getAssetPaths(html) {
  return [...html.matchAll(/(?:src|href)=["']([^"']*\/assets\/[^"']+)["']/gi)]
    .map(match => match[1])
    .filter((value, index, all) => all.indexOf(value) === index);
}

const report = { origin: base.origin, checks: {} };

// Validate the generated build itself when this workflow has built it.
{
  let buildAvailable = true;
  try {
    await access(join(buildDir, 'index.html'));
  } catch (error) {
    if (error.code === 'ENOENT') buildAvailable = false;
    else throw error;
  }

  if (!buildAvailable) {
    report.checks.localBuildAssets = 'skipped (this workflow does not create a local build)';
  } else {
    const html = await readFile(join(buildDir, 'index.html'), 'utf8');
    assert(/SkyCall/i.test(html), 'Built index.html does not identify SkyCall.');
    assert(!/src=["'][^"']*\/src\/main\.jsx/i.test(html), 'Built HTML still points to the unbundled React source.');
    const assets = getAssetPaths(html);
    assert(assets.some(path => /\.js(?:\?|$)/i.test(path)), 'Built HTML has no JavaScript bundle under /assets/.');
    assert(assets.some(path => /\.css(?:\?|$)/i.test(path)), 'Built HTML has no CSS bundle under /assets/.');
    for (const asset of assets) {
      const pathname = new URL(asset, 'https://build.invalid').pathname;
      const relative = pathname.slice(pathname.lastIndexOf('/assets/') + 1);
      const bytes = await readFile(join(buildDir, relative));
      assert(bytes.length > 0, 'Built asset is empty: ' + asset);
      if (/\.js(?:\?|$)/i.test(asset)) assertJavaScriptBody(bytes.toString('utf8'), 'Built JavaScript asset ' + asset);
    }
    report.checks.localBuildAssets = 'pass (' + assets.length + ' assets)';
  }
}

if (process.env.SKYCALL_SKIP_REMOTE_CHECK !== 'true') {
  // The TWA host must serve the app and every bundle referenced by its HTML.
  {
    const { response } = await get('/');
    const html = await response.text();
    assert(response.status === 200, `Root returned HTTP ${response.status}`);
    assert((response.headers.get('content-type') || '').includes('text/html'), 'Root did not return HTML.');
    assert(/SkyCall/i.test(html), 'Root HTML does not identify SkyCall.');
    assert(/type=[\"']module[\"'][^>]*src=|src=[\"'][^\"']+[\"'][^>]*type=[\"']module[\"']/i.test(html), 'Production HTML has no module entry point.');
    assert(/startup-watchdog\.js/.test(html), 'Production HTML does not load the startup watchdog.');
    assert(!/src=["'][^"']*\/src\/main\.jsx/i.test(html), 'Production HTML points to unbundled React source.');
    const assets = getAssetPaths(html);
    assert(assets.some(path => /\.js(?:\?|$)/i.test(path)), 'Production HTML has no JavaScript bundle under /assets/.');
    assert(assets.some(path => /\.css(?:\?|$)/i.test(path)), 'Production HTML has no CSS bundle under /assets/.');
    for (const asset of assets) {
      const { response: assetResponse, url: assetUrl } = await getProductionAsset(asset);
      assert(assetResponse.status === 200, `Production asset ${assetUrl.href} returned HTTP ${assetResponse.status}`);
      const type = assetResponse.headers.get('content-type') || '';
      if (/\.js(?:\?|$)/i.test(asset)) assert(/javascript|ecmascript/i.test(type), `JavaScript asset ${assetUrl.href} has wrong content type: ${type}`);
      if (/\.css(?:\?|$)/i.test(asset)) assert(type.includes('text/css'), `CSS asset ${assetUrl.href} has wrong content type: ${type}`);
      const body = await assetResponse.text();
      if (/\.js(?:\?|$)/i.test(asset)) assertJavaScriptBody(body, 'Production JavaScript asset ' + asset);
      else assert(body.trim().length > 0, `Production asset is empty: ${asset}`);
    }
    report.checks.rootAppAndBundles = `pass (${assets.length} assets fetched)`;
  }
  
  // Confirm the app shell and service worker are reachable for installed PWA updates.
  {
    const { response } = await get('/sw.js');
    assert(response.status === 200, `Service worker returned HTTP ${response.status}`);
    const source = await response.text();
    assert(source.includes('addEventListener') && source.includes('fetch'), 'Service worker response is not the expected script.');
    assert(source.includes('startup-watchdog.js'), 'Service worker does not precache the startup watchdog.');
    report.checks.serviceWorker = 'pass';
  }
  
  // The recovery script itself must be served as executable JavaScript, not an SPA HTML fallback.
  {
    const { response } = await get('/startup-watchdog.js');
    assert(response.status === 200, `Startup watchdog returned HTTP ${response.status}`);
    const type = response.headers.get('content-type') || '';
    assert(/javascript|ecmascript/i.test(type), `Startup watchdog has wrong content type: ${type}`);
    const source = await response.text();
    assertJavaScriptBody(source, 'Startup watchdog');
    assert(source.includes('SKYCALL_STARTUP_TIMEOUT_MS') && source.includes('skycall-recovery'), 'Startup watchdog recovery logic is missing.');
    report.checks.startupWatchdog = 'pass';
  }
  
  // The web manifest must describe the expected installed-app experience.
  {
    const { response, url } = await get('/manifest.webmanifest');
    assert(response.status === 200, `Manifest returned HTTP ${response.status}`);
    assert((response.headers.get('content-type') || '').includes('json'), 'Manifest response is not served as JSON.');
    const manifest = await response.json();
    assert(manifest.name === 'SkyCall', 'Manifest name must be SkyCall.');
    assert(manifest.display === 'standalone', 'Manifest display must be standalone.');
    assert(manifest.orientation === 'portrait', 'Manifest orientation must be portrait.');
    assert(typeof manifest.start_url === 'string' && typeof manifest.scope === 'string', 'Manifest start_url and scope are required.');
    assert(Array.isArray(manifest.icons) && manifest.icons.length > 0, 'Manifest icons are required.');
    const icon = manifest.icons.find(item => String(item.sizes || '').split(/\s+/).includes('512x512')) || manifest.icons[0];
    const iconUrl = new URL(icon.src, url);
    const iconResponse = await fetch(iconUrl, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
    assert(iconResponse.status === 200, `Manifest icon returned HTTP ${iconResponse.status}`);
    const bytes = new Uint8Array(await iconResponse.arrayBuffer());
    assert(bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47, 'Manifest icon is not a valid PNG.');
    report.checks.webManifestAndIcon = 'pass';
  }
  
  // Validate Digital Asset Links without mistaking the SPA fallback for JSON.
  {
    const { response } = await get('/.well-known/assetlinks.json');
    const contentType = response.headers.get('content-type') || '';
    if (response.status === 404 || contentType.includes('text/html')) {
      throw new Error('Digital Asset Links is not published at the Android origin.');
    } else {
      assert(response.status === 200, `Digital Asset Links returned HTTP ${response.status}`);
      assert(contentType.includes('json'), 'Digital Asset Links endpoint did not return JSON.');
      const links = await response.json();
      const valid = Array.isArray(links) && links.some(item =>
        item?.relation?.includes('delegate_permission/common.handle_all_urls') &&
        item?.target?.namespace === 'android_app' &&
        item?.target?.package_name === 'app.skycall.mobile' &&
        Array.isArray(item?.target?.sha256_cert_fingerprints) &&
        item.target.sha256_cert_fingerprints.includes(expectedAndroidFingerprint) &&
        item.target.sha256_cert_fingerprints.every(value => /^[A-F0-9:]{95}$/.test(value))
      );
      assert(valid, 'Digital Asset Links has no valid SkyCall Android app association.');
      report.checks.digitalAssetLinks = 'pass';
    }
  }
  
  
}

console.log(JSON.stringify(report, null, 2));
