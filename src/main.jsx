import React from 'react';
import { Capacitor } from '@capacitor/core';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
import './device-layout.css';

// Distinguish native apps and installed PWAs from ordinary browser tabs without
// changing authentication, routing, or shared app data.
function syncInstalledMode() {
  const standaloneQuery = window.matchMedia('(display-mode: standalone)');
  const isInstalled = Capacitor.isNativePlatform() || standaloneQuery.matches || window.navigator.standalone === true;
  document.documentElement.classList.toggle('is-installed-app', isInstalled);
  document.documentElement.dataset.appMode = isInstalled ? 'installed' : 'browser';
}

syncInstalledMode();
const standaloneQuery = window.matchMedia('(display-mode: standalone)');
if (standaloneQuery.addEventListener) {
  standaloneQuery.addEventListener('change', syncInstalledMode);
} else if (standaloneQuery.addListener) {
  // Compatibility fallback for older Safari versions.
  standaloneQuery.addListener(syncInstalledMode);
}
window.addEventListener('pageshow', syncInstalledMode);

class StartupErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('SkyCall failed while rendering:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="startup-failure" role="alert">
          <div>
            <h1>SkyCall couldn't finish loading</h1>
            <p>Please check your connection and try again.</p>
            <button type="button" onClick={() => window.location.reload()}>Reload SkyCall</button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StartupErrorBoundary>
      <App />
    </StartupErrorBoundary>
  </React.StrictMode>
);
// Let the external watchdog know the application entry point ran successfully.
document.documentElement.dataset.skycallBooted = 'true';

let deferredInstallPrompt = null;
if (!Capacitor.isNativePlatform()) {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    window.dispatchEvent(new Event('skycall-install-available'));
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
  });
  window.__skycallInstallApp = async () => {
    if (!deferredInstallPrompt) return 'unavailable';
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    return choice?.outcome || 'dismissed';
  };
}

if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  let hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !refreshing) {
      refreshing = true;
      window.location.reload();
      return;
    }
    hadController = true;
  });

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        `${import.meta.env.BASE_URL}sw.js`,
        { updateViaCache: 'none' }
      );

      const announceWaitingWorker = () => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          window.dispatchEvent(new Event('skycall-update-available'));
        }
      };
      announceWaitingWorker();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            window.dispatchEvent(new Event('skycall-update-available'));
          }
        });
      });

      const checkForUpdate = () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(error => {
            console.warn('SkyCall could not check for an update:', error);
          });
        }
      };

      checkForUpdate();
      window.setInterval(checkForUpdate, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', checkForUpdate);
    } catch (error) {
      console.error('Could not register the service worker:', error);
    }
  });
}
