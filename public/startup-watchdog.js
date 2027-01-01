(() => {
  const SKYCALL_STARTUP_TIMEOUT_MS = 12000;

  window.setTimeout(() => {
    if (document.documentElement.dataset.skycallBooted === 'true') return;
    const root = document.getElementById('root');
    if (!root) return;

    root.innerHTML = `
      <main role="alert" style="min-height:100vh;display:grid;place-content:center;justify-items:center;gap:14px;padding:28px;text-align:center;background:#f5f1e9;color:#51463b;font-family:system-ui,sans-serif">
        <strong style="font-family:Georgia,serif;font-size:36px">SkyCall</strong>
        <h1 style="font-size:22px;margin:0">SkyCall couldn't start</h1>
        <p style="max-width:30rem;line-height:1.5">The app couldn't finish loading. Check your connection, then try again. You can also open the SkyCall website directly.</p>
        <button id="skycall-retry" type="button" style="padding:12px 22px;border:0;border-radius:24px;background:#15122f;color:white;font-size:16px">Try again</button>
        <a href="https://michaeladendorff9541-a11y.github.io/SkyCall/" style="color:#51463b">Open the SkyCall website instead</a>
      </main>`;
    document.getElementById('skycall-retry')?.addEventListener('click', () => window.location.reload());
  }, SKYCALL_STARTUP_TIMEOUT_MS);
})();