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

export function stop() {
  unsubs.forEach((u) => u());
  unsubs = [];
  store.uid = null;
  store.profile = null;
  COLS.forEach((c) => { store[c] = []; });
  Object.keys(store.ready).forEach((k) => { store.ready[k] = false; });
  store.error = null;
}

export function retry(user) { start(user); emit(); }

/* ---------- Finders ---------- */
export const findRecommender = (id) => store.recommenders.find((r) => r.id === id);
export const findApplication = (id) => store.applications.find((a) => a.id === id);
export const findRequest = (id) => store.requests.find((r) => r.id === id);

/* ---------- Validation (messages say what to do, not just what is wrong) ---------- */
export function validateRecommender(v) {
  const e = {};
  if (!String(v.name || '').trim()) e.name = 'Add their name so you can find them later.';
  if (!String(v.email || '').trim()) e.email = 'Add their email so drafts can open in your mail app.';
  else if (!isEmail(v.email)) e.email = 'That email looks incomplete. It should look like name@university.edu.';
  return e;
}

export function validateApplication(v) {
  const e = {};
  if (!String(v.university || '').trim()) e.university = 'Add the university.';
  if (!String(v.program || '').trim()) e.program = 'Add the program, for example MSc Computer Science.';
  if (!String(v.deadline || '').trim()) e.deadline = 'Add the deadline as YYYY-MM-DD.';
  else if (!isValidDate(v.deadline)) e.deadline = "That date doesn't exist. Use YYYY-MM-DD, for example 2027-01-15.";
  const n = Number(v.lettersNeeded);
  if (v.lettersNeeded !== '' && v.lettersNeeded != null && (!Number.isInteger(n) || n < 1 || n > 10)) e.lettersNeeded = 'Use a whole number from 1 to 10.';
  return e;
}

export function validateRequest(v, editingId, today) {
  const e = {};
  if (!v.recommenderId) e.recommenderId = 'Choose who is writing this letter.';
  if (!v.applicationId) e.applicationId = 'Choose which program it is for.';
  if (!STATUSES.includes(v.status)) e.status = 'Choose where things stand.';
  if (v.status && v.status !== 'not_asked') {
    if (!String(v.askedOn || '').trim()) e.askedOn = "Add the day you sent the request. Haven't sent it yet? Choose “Not asked yet”.";
    else if (!isValidDate(v.askedOn)) e.askedOn = "That date doesn't exist. Use YYYY-MM-DD.";
    else if (diffDays(v.askedOn, today) > 0) e.askedOn = "That's in the future. Use the day you actually sent it.";
  }
  if (v.recommenderId && v.applicationId && !v.newRecommender && !v.newApplication) {
    const dup = store.requests.find((r) => r.id !== editingId && r.recommenderId === v.recommenderId && r.applicationId === v.applicationId);
    if (dup) {
      e.recommenderId = 'This person is already writing for this program. Open that request to update it.';
      // Not enumerable, so error summaries ignore it; callers can link to the existing request.
      Object.defineProperty(e, 'duplicateId', { value: dup.id, enumerable: false });
    }
  }
  return e;
}

/* ---------- Undo: put documents back exactly as they were ---------- */
const TS_KEYS = ['createdAt', 'updatedAt'];
function snapshotDocs(items) {
  return items.map(({ name, id }) => {
    const found = store[name].find((x) => x.id === id);
    if (!found) return { name, id, data: null };
    const { id: _id, ...rest } = found;
    // Keep Timestamps as they are (a JSON copy would turn them into plain maps, which the rules reject).
    const data = {};
    for (const [k, v] of Object.entries(rest)) data[k] = TS_KEYS.includes(k) ? v : structuredClone(v);
    return { name, id, data };
  });
}
const withoutId = (o) => { const { id, ...rest } = o || {}; return rest; };
/** A Firestore Timestamp again, whatever shape it was copied into; a pending one becomes a new server time. */
function toTimestamp(v) {
  if (v instanceof Timestamp) return v;
  if (v && typeof v.seconds === 'number' && typeof v.nanoseconds === 'number') return new Timestamp(v.seconds, v.nanoseconds);
  return serverTimestamp();
}
function forWrite(name, data) {
  const out = { ...data };
  if ('createdAt' in out || name !== 'requests') out.createdAt = toTimestamp(out.createdAt);
  if (name === 'requests') out.updatedAt = serverTimestamp();
  return out;
}
/** Plain copy for the export file: Timestamps become ISO strings. */
function stripId(o) {
  const { id, ...rest } = o;
  return JSON.parse(JSON.stringify(rest, (k, v) => (v && typeof v === 'object' && typeof v.seconds === 'number' && typeof v.nanoseconds === 'number'
    ? new Date(v.seconds * 1000 + v.nanoseconds / 1e6).toISOString() : v)));
