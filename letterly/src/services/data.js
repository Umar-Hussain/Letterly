// Firestore data layer. Each person's data lives under users/{uid}/... and the security
// rules (firestore.rules) make sure nobody else can read or write it.
// Writes update the local cache instantly (so the app also works offline) and sync in the background.
import {
  collection, doc, onSnapshot, setDoc, deleteDoc, writeBatch, getDocsFromServer, serverTimestamp,
  waitForPendingWrites, Timestamp,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { addDays, diffDays, isEmail, isValidDate } from '../lib/util.js';

const COLS = ['recommenders', 'applications', 'requests'];
export const STATUSES = ['not_asked', 'asked', 'reminded', 'agreed', 'submitted', 'declined'];

export const store = {
  uid: null,
  profile: null,
  recommenders: [],
  applications: [],
  requests: [],
  ready: { profile: false, recommenders: false, applications: false, requests: false },
  error: null,
  pendingWrites: false,
};

const listeners = new Set();
let unsubs = [];
let writeErrorHandler = () => {};

export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const onWriteError = (fn) => { writeErrorHandler = fn; };
const emit = () => listeners.forEach((fn) => fn());

export const isLoading = () => !Object.values(store.ready).every(Boolean);

const userDoc = () => doc(db, 'users', store.uid);
const col = (name) => collection(db, 'users', store.uid, name);
const ref = (name, id) => doc(db, 'users', store.uid, name, id);

/** Fire a write without blocking the UI. Errors (for example, permission problems) are reported once. */
function write(promise) {
  promise.catch((err) => writeErrorHandler(err));
}

/** Update the in-memory copy straight away, so the next screen sees the change even before
    Firestore's own snapshot arrives. The snapshot then replaces it with the stored version. */
function local(name, id, data) {
  const list = store[name].filter((x) => x.id !== id);
  if (data) list.push({ id, ...data });
  store[name] = list;
  emit();
}

/* ---------- Live subscriptions ---------- */
export function start(user) {
  stop();
  store.uid = user.uid;
  store.error = null;
  const onErr = (err) => { store.error = err; emit(); };

  unsubs.push(onSnapshot(userDoc(), (snap) => {
    if (!snap.exists() && !snap.metadata.fromCache) {
      // First visit: create the profile with sensible defaults.
      write(setDoc(userDoc(), {
        name: txt(user.displayName, 120),
        email: txt(user.email, 320),
        settings: { reminderMode: 'daily', reminderHour: 9, theme: 'system' },
        createdAt: serverTimestamp(),
      }));
      return;
    }
    if (snap.exists()) {
      const d = snap.data();
      store.profile = {
        name: d.name || '', email: d.email || user.email || '',
        settings: { reminderMode: 'daily', reminderHour: 9, theme: 'system', ...(d.settings || {}) },
      };
      store.ready.profile = true;
      emit();
    }
  }, onErr));

  for (const name of COLS) {
    unsubs.push(onSnapshot(col(name), { includeMetadataChanges: true }, (snap) => {
      store[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      store.ready[name] = true;
      store.pendingWrites = snap.metadata.hasPendingWrites;
      emit();
    }, onErr));
  }
}
