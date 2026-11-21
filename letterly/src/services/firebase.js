// Firebase set-up. The project keys live in src/firebase-config.js (see SETUP.md).
// With VITE_EMULATORS=1 the app talks to the local Firebase emulators instead (for development and tests).
import { initializeApp } from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, browserSessionPersistence, browserPopupRedirectResolver,
  connectAuthEmulator,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
} from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { firebaseConfig } from '../firebase-config.js';

export const isNative = Capacitor.isNativePlatform();
const useEmulators = import.meta.env.VITE_EMULATORS === '1';

const config = useEmulators
  ? { apiKey: 'emulator', authDomain: 'demo-letterly.firebaseapp.com', projectId: 'demo-letterly', appId: 'emulator' }
  : firebaseConfig;

/** False when the app was built without Firebase keys. main.js shows a setup error instead of the app. */
export const configured = !!(config && config.apiKey && config.projectId);

export let auth = null;
export let db = null;

if (configured) {
  const app = initializeApp(config);
  // initializeAuth (not getAuth) keeps sign-in working inside the Android WebView: getAuth would load
  // the pop-up/redirect resolver, which needs a hidden iframe the WebView can't use. The session lives in
  // IndexedDB (survives app restarts). By design there is no localStorage fallback: no session token
  // is ever kept in localStorage. Browsers that block IndexedDB keep the session for the tab only.
  auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserSessionPersistence],
    ...(isNative ? {} : { popupRedirectResolver: browserPopupRedirectResolver }),
  });
  // Offline cache: letters stay readable and editable without a connection, and sync later.
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8081);
  }
}
