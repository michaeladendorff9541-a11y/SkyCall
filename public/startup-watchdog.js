(() => {
  const SKYCALL_STARTUP_TIMEOUT_MS = 12000;
  const RECOVERY_KEY = 'skycall-startup-cache-recovery-v1';

  window.setTimeout(async () => {
    if (document.documentElement.dataset.skycallBooted === 'true') return;

    // A stale installed service worker can keep serving an obsolete or broken
    // app shell. On the first failed boot, clear only SkyCall's own shell
    // caches, unregister only this app's worker, and retry once from the network.
    let alreadyRecovered = new URL(window.location.href).searchParams.has('skycall-recovery');
    try {
      alreadyRecovered = alreadyRecovered || window.sessionStorage.getItem(RECOVERY_KEY) === 'done';
    } catch {}

    if (!alreadyRecovered) {
      try {
        window.sessionStorage.setItem(RECOVERY_KEY, 'done');
      } catch {}

      try {
        if ('serviceWorker' in navigator) {
          const appScope = new URL('./', window.location.href).href;
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations
            .filter(registration => registration.scope === appScope)
            .map(registration => registration.unregister()));
        }
      } catch (error) {
        console.warn('SkyCall could not reset its service worker:', error);
      }

      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.filter(key => key.startsWith('skycall-shell-')).map(key => caches.delete(key)));
        }
      } catch (error) {
        console.warn('SkyCall could not clear its app-shell cache:', error);
      }

      const retryUrl = new URL(window.location.href);
      retryUrl.searchParams.set('skycall-recovery', String(Date.now()));
      window.location.replace(retryUrl.href);
      return;
    }

    const root = document.getElementById('root');
    if (!root) return;
    root.innerHTML = `
      <main role="alert" style="min-height:100vh;display:grid;place-content:center;justify-items:center;gap:14px;padding:28px;text-align:center;background:#f5f1e9;color:#51463b;font-family:system-ui,sans-serif">
        <strong style="font-family:Georgia,serif;font-size:36px">SkyCall</strong>
        <h1 style="font-size:22px;margin:0">SkyCall couldn't start</h1>
        <p style="max-width:30rem;line-height:1.5">SkyCall tried a clean reload but the app still couldn't start. You can open the hosted website directly or retry.</p>
        <button id="skycall-retry" type="button" style="padding:12px 22px;border:0;border-radius:24px;background:#15122f;color:white;font-size:16px">Try again</button>
        <a href="https://michaeladendorff9541-a11y.github.io/SkyCall/" style="color:#51463b">Open the SkyCall website instead</a>
      </main>`;
    document.getElementById('skycall-retry')?.addEventListener('click', () => {
      try { window.sessionStorage.removeItem(RECOVERY_KEY); } catch {}
      const retryUrl = new URL(window.location.href);
      retryUrl.searchParams.delete('skycall-recovery');
      window.location.replace(retryUrl.href);
    });
  }, SKYCALL_STARTUP_TIMEOUT_MS);
})();