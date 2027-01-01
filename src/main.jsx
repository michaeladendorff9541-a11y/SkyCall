import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
import './device-layout.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if ('serviceWorker' in navigator) {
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
