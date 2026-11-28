import React from 'react';
import { createRoot } from 'react-dom/client';
import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

import './theme/variables.css';
import './theme/global.css';
import './i18n';

import App from './App';
import { initFirebaseAppCheck, getFirebaseRemoteConfig } from './config/firebase';
import { fetchAndActivate } from 'firebase/remote-config';

try { initFirebaseAppCheck(); } catch (error) { console.warn('App Check initialization failed:', error); }

// Bootstrap Firebase Remote Config — applies feature flags before first render
(async () => {
  try {
    const rc = getFirebaseRemoteConfig();
    if (rc) {
      await fetchAndActivate(rc);
    }
  } catch (err) {
    console.warn('[RemoteConfig] fetchAndActivate failed (offline or unconfigured):', err);
  }
})();

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
