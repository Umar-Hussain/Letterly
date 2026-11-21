// Firebase web app keys for the Letterly project (to use your own project, see SETUP.md).
// Set these via .env.local (VITE_FIREBASE_*) so credentials are never committed to version control.
const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};

export const firebaseConfig = {
  projectId: env.VITE_FIREBASE_PROJECT_ID || "",
  appId: env.VITE_FIREBASE_APP_ID || "",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "",
  apiKey: env.VITE_FIREBASE_API_KEY || "",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  projectNumber: env.VITE_FIREBASE_PROJECT_NUMBER || "",
  version: "2"
};
