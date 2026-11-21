// Sign-up, sign-in, Google, password reset, sign-out, re-authentication and account deletion.
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, signInWithCredential,
  GoogleAuthProvider, EmailAuthProvider, sendPasswordResetEmail, signOut as fbSignOut, updateProfile,
  onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, deleteUser,
} from 'firebase/auth';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { auth, isNative } from './firebase.js';

/** Turn Firebase error codes into short, friendly sentences. */
export function authMessage(err) {
  const code = err?.code || '';
  const map = {
    'auth/invalid-credential': "That email and password don't match. Try again, or reset your password.",
    'auth/wrong-password': "That email and password don't match. Try again, or reset your password.",
    'auth/user-not-found': "That email and password don't match. Try again, or reset your password.",
    'auth/invalid-email': "That email address doesn't look quite right.",
    'auth/missing-email': 'Enter your email address first.',
    'auth/email-already-in-use': 'You already have an account with this email. Sign in instead.',
    'auth/weak-password': 'Choose a longer password: at least 8 characters.',
    'auth/missing-password': 'Enter your password.',
    'auth/too-many-requests': 'Too many tries in a row. Wait a few minutes, or reset your password.',
    'auth/network-request-failed': "You're offline. Connect to the internet and try again.",
    'auth/user-disabled': 'This account has been switched off.',
    'auth/user-token-expired': 'Your session ended. Please sign in again.',
    'auth/requires-recent-login': 'For your security, confirm it’s you first.',
    'auth/account-exists-with-different-credential': 'This email already uses a password. Sign in with your password instead.',
    'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
    'auth/operation-not-allowed': 'This sign-in method is switched off for now.',
    'auth/user-mismatch': 'That’s a different Google account. Choose the one you use for Letterly.',
    'auth/credential-already-in-use': 'That Google account already belongs to another Letterly account.',
    'auth/invalid-login-credentials': "That email and password don't match. Try again, or reset your password.",
    'auth/web-storage-unsupported': 'Your browser is blocking storage, so we can’t keep you signed in. Turn off private mode or allow site data.',
    'auth/google-not-configured': 'Google sign-in isn’t set up in this copy of the app. Use your email and password instead.',
    'auth/no-google-account': 'Add a Google account to this phone first (Settings, then Accounts), or use your email and password.',
  };
  if (map[code]) return map[code];
  const msg = err?.message || '';
  // Native Google sign-in (Credential Manager / Play services) reports problems as plain messages.
  if (/developer_error|\b10\b:|status code: 10|SHA-?1/i.test(msg)) return map['auth/google-not-configured'];
  if (/no credentials available|NoCredentialException|no google accounts?/i.test(msg)) return map['auth/no-google-account'];
  if (/network|offline|unavailable/i.test(`${code} ${msg}`)) return map['auth/network-request-failed'];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return map['auth/network-request-failed'];
  return "Something went wrong on our side. Please try again in a moment.";
}

/** True when the person closed the Google window themselves. We stay quiet then. */
export function isCancel(err) {
  const s = `${err?.code || ''} ${err?.message || ''}`;
  return /popup-closed-by-user|cancelled-popup-request|canceled|cancelled|12501/i.test(s);
}

export const watchAuth = (cb) => onAuthStateChanged(auth, cb);

export async function signUp(name, email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name) await updateProfile(cred.user, { displayName: name.trim() });
  return cred.user;
}

export async function signIn(email, password) {
  return (await signInWithEmailAndPassword(auth, email.trim(), password)).user;
}

/** Native account picker (Android). With skipNativeAuth the plugin only returns Google's ID token;
    the JS SDK does the actual Firebase sign-in, so onAuthStateChanged stays the single source of truth. */
async function nativeGoogleCredential() {
  const res = await FirebaseAuthentication.signInWithGoogle();
  const idToken = res?.credential?.idToken;
  if (!idToken) throw Object.assign(new Error('No Google ID token returned'), { code: 'auth/google-not-configured' });
  return GoogleAuthProvider.credential(idToken);
}

/** Google sign-in: native account picker on Android, pop-up on the web. */
export async function signInWithGoogle() {
  if (isNative) {
    return (await signInWithCredential(auth, await nativeGoogleCredential())).user;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth, provider)).user;
}

export const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim());

/** Signs out of Firebase and clears the native Google session, so the next Google sign-in shows the
    account picker again instead of silently reusing the last account. */
export async function signOut() {
  if (isNative) { try { await FirebaseAuthentication.signOut(); } catch { /* not signed in natively */ } }
  await fbSignOut(auth);
}

export function providerOf(user) {
  return user?.providerData?.some((p) => p.providerId === 'password') ? 'password' : 'google.com';
}

/** Confirm identity before sensitive actions (deleting the account). */
export async function reauthenticate(user, password) {
  if (providerOf(user) === 'password') {
    return reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  }
  // Re-auth fails with auth/user-mismatch if a different Google account is picked.
  if (isNative) return reauthenticateWithCredential(user, await nativeGoogleCredential());
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account', ...(user.email ? { login_hint: user.email } : {}) });
  return reauthenticateWithPopup(user, provider);
}

/** Deletes the Firebase user. Needs a recent sign-in: call reauthenticate() first. If it still fails
    with auth/requires-recent-login, nothing was deleted on the auth side. */
export async function deleteAccount(user) {
  await deleteUser(user);
  if (isNative) { try { await FirebaseAuthentication.signOut(); } catch { /* ignore */ } }
}
