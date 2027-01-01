import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const origin = process.env.SKYCALL_STARTUP_TEST_ORIGIN || 'http://127.0.0.1:4173';
const manageServer = !process.env.SKYCALL_STARTUP_TEST_ORIGIN;
const server = manageServer ? spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, VITE_BASE_PATH: '/' },
}) : null;
let serverOutput = '';
server?.stdout.on('data', chunk => { serverOutput += chunk.toString(); });
server?.stderr.on('data', chunk => { serverOutput += chunk.toString(); });

async function waitForServer() {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(origin);
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error('Vite preview did not become ready. ' + serverOutput);
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });

  // Normal cold start: the React entry must execute and leave the splash screen.
  const normal = await browser.newPage();
  const runtimeErrors = [];
  const failedRequests = [];
  const badResponses = [];
  normal.on('pageerror', error => runtimeErrors.push(error.message));
  normal.on('requestfailed', request => failedRequests.push(request.url() + ': ' + (request.failure()?.errorText || 'request failed')));
  normal.on('response', response => { if (response.status() >= 400) badResponses.push(response.status() + ' ' + response.url()); });
  normal.on('console', message => {
    if (message.type() === 'error') runtimeErrors.push(message.text());
  });
  const response = await normal.goto(origin, { waitUntil: 'domcontentloaded', timeout: 30000 });
  if (!response || response.status() !== 200) throw new Error('Cold start returned no successful HTML response.');
  try {
    await normal.waitForFunction(() => document.documentElement.dataset.skycallBooted === 'true', null, { timeout: 15000 });
  } catch (error) {
    const state = await normal.evaluate(() => ({ url: location.href, html: document.documentElement.outerHTML.slice(0, 5000) }));
    throw new Error('React entry did not mark startup complete. ' + JSON.stringify({ runtimeErrors, failedRequests, badResponses, state, error: error.message }));
  }
  await normal.waitForTimeout(6500);
  const normalState = await normal.evaluate(() => ({
    booted: document.documentElement.dataset.skycallBooted === 'true',
    text: document.getElementById('root')?.innerText || '',
    watchdogFailure: Boolean(document.getElementById('skycall-retry')),
    splashVisible: Boolean(document.querySelector('#root .splash-screen')),
  }));
  if (!normalState.booted || normalState.watchdogFailure || normalState.splashVisible || !normalState.text.trim()) {
    throw new Error('Cold start did not reach a usable screen: ' + JSON.stringify(normalState));
  }
  if (runtimeErrors.length) throw new Error('Browser runtime errors during cold start: ' + runtimeErrors.join(' | '));
  console.log('PASS cold browser startup: React booted and loading screen cleared.');

  // Wait for the first install to finish, then reload once so the page is
  // definitely controlled before simulating a lost network connection.
  const workerState = await normal.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const registration = await navigator.serviceWorker.ready;
    return {
      supported: true,
      scope: registration.scope,
      active: registration.active?.state || 'missing',
      controlledBeforeReload: Boolean(navigator.serviceWorker.controller),
    };
  });
  if (!workerState.supported || workerState.active !== 'activated') {
    throw new Error('SkyCall service worker did not activate: ' + JSON.stringify(workerState));
  }
  await normal.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await normal.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), null, { timeout: 15000 });
  await normal.context().setOffline(true);
  try {
    await normal.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await normal.waitForFunction(() => document.documentElement.dataset.skycallBooted === 'true', null, { timeout: 15000 });
    await normal.waitForTimeout(4500);
    const offlineState = await normal.evaluate(() => ({
      booted: document.documentElement.dataset.skycallBooted === 'true',
      text: document.getElementById('root')?.innerText || '',
      watchdogFailure: Boolean(document.getElementById('skycall-retry')),
    }));
    if (!offlineState.booted || offlineState.watchdogFailure || !offlineState.text.trim()) {
      throw new Error('Cached PWA shell did not start while offline: ' + JSON.stringify(offlineState));
    }
    console.log('PASS offline PWA startup: cached app shell and bundles remain usable without a network connection.');
  } finally {
    await normal.context().setOffline(false);
  }
  await normal.close();

  // Failure injection: block every application JS bundle. The watchdog must
  // attempt one clean recovery, then show its recovery UI instead of hanging.
  const broken = await browser.newPage({ serviceWorkers: 'block' });
  await broken.route('**/assets/*.js', route => route.abort());
  await broken.goto(origin, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await broken.waitForURL(url => url.searchParams.has('skycall-recovery'), { timeout: 20000 });
  await broken.getByRole('heading', { name: /SkyCall couldn't start/i }).waitFor({ timeout: 20000 });
  const recoveryVisible = await broken.getByRole('button', { name: 'Try again' }).isVisible();
  if (!recoveryVisible) throw new Error('Startup failure recovery screen did not provide a retry action.');
  console.log('PASS startup failure injection: blocked JS bundles trigger one clean retry and a visible recovery screen.');
  await broken.close();

  console.log('STARTUP_DIAGNOSTICS_PASSED');
} finally {
  if (browser) await browser.close();
  server?.kill('SIGTERM');
}
