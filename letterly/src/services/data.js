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
        settings: { reminderMode: 'daily', reminderHour: 9, theme: 'light' },
        createdAt: serverTimestamp(),
      }));
      return;
    }
    if (snap.exists()) {
      const d = snap.data();
      store.profile = {
        name: d.name || '', email: d.email || user.email || '',
        settings: { reminderMode: 'daily', reminderHour: 9, theme: 'light', ...(d.settings || {}) },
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
  if (!String(v.deadline || '').trim()) e.deadline = 'Pick the deadline from the calendar.';
  else if (!isValidDate(v.deadline)) e.deadline = "That date doesn't exist. Pick it from the calendar.";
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
    else if (!isValidDate(v.askedOn)) e.askedOn = "That date doesn't exist. Pick it from the calendar.";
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
}
function undoFrom(before) {
  return () => {
    if (!store.uid) return;
    const b = writeBatch(db);
    before.forEach(({ name, id, data }) => (data ? b.set(ref(name, id), forWrite(name, data)) : b.delete(ref(name, id))));
    before.forEach(({ name, id, data }) => local(name, id, data));
    write(b.commit());
  };
}

/** Trimmed text, cut to the size firestore.rules allows (so a very long paste still saves). */
const txt = (v, max) => String(v || '').trim().slice(0, max);

/* ---------- Recommenders ---------- */
const recFields = (v) => ({
  name: txt(v.name, 120), title: txt(v.title, 60), salutation: txt(v.salutation, 120),
  email: txt(v.email, 320), relationship: txt(v.relationship, 300),
  courses: txt(v.courses, 1000), notes: txt(v.notes, 4000),
});

export function addRecommender(v) {
  const r = doc(col('recommenders'));
  local('recommenders', r.id, recFields(v));
  write(setDoc(r, { ...recFields(v), createdAt: serverTimestamp() }));
  return r.id;
}
export function updateRecommender(id, v) {
  local('recommenders', id, { ...withoutId(findRecommender(id)), ...recFields(v) });
  write(setDoc(ref('recommenders', id), recFields(v), { merge: true }));
}
export function deleteRecommender(id) {
  const items = [{ name: 'recommenders', id }, ...store.requests.filter((q) => q.recommenderId === id).map((q) => ({ name: 'requests', id: q.id }))];
  const before = snapshotDocs(items);
  const b = writeBatch(db);
  items.forEach(({ name, id: i }) => { b.delete(ref(name, i)); local(name, i, null); });
  write(b.commit());
  return undoFrom(before);
}

/* ---------- Programs (applications) ---------- */
const appFields = (v) => ({
  university: txt(v.university, 200), program: txt(v.program, 200),
  degree: txt(v.degree, 100), deadline: String(v.deadline || '').trim(),
  lettersNeeded: v.lettersNeeded === '' || v.lettersNeeded == null ? 3 : Number(v.lettersNeeded),
  portalUrl: txt(v.portalUrl, 2000), notes: txt(v.notes, 4000),
});

export function addApplication(v) {
  const r = doc(col('applications'));
  local('applications', r.id, appFields(v));
  write(setDoc(r, { ...appFields(v), createdAt: serverTimestamp() }));
  return r.id;
}
export function updateApplication(id, v) {
  local('applications', id, { ...withoutId(findApplication(id)), ...appFields(v) });
  write(setDoc(ref('applications', id), appFields(v), { merge: true }));
}
export function deleteApplication(id) {
  const items = [{ name: 'applications', id }, ...store.requests.filter((q) => q.applicationId === id).map((q) => ({ name: 'requests', id: q.id }))];
  const before = snapshotDocs(items);
  const b = writeBatch(db);
  items.forEach(({ name, id: i }) => { b.delete(ref(name, i)); local(name, i, null); });
  write(b.commit());
  return undoFrom(before);
}

/* ---------- Letter requests ---------- */
function applyStatus(req, status, on) {
  req.status = status;
  if (status === 'not_asked') req.askedOn = '';
  if (['asked', 'reminded', 'agreed', 'declined', 'submitted'].includes(status) && !req.askedOn) req.askedOn = on;
  if (status === 'agreed') { req.agreedOn = on; req.repliedOn = req.repliedOn || on; }
  if (status === 'declined') req.repliedOn = req.repliedOn || on;
  if (status === 'submitted') req.submittedOn = on;
  req.snoozedUntil = '';
  req.dismissedStatus = ''; // a new status makes earlier snoozes and dismissals out of date
}

/** A status change made by the student (stepper or Edit request): set the dates, and moving to
    "Followed up, waiting" records a follow-up dated that day, so the advice matches the status. */
function enterStatus(req, status, on) {
  const was = req.status;
  applyStatus(req, status, on);
  if (status === 'reminded' && was !== 'reminded') req.followUps = [...(req.followUps || []), { on, note: 'Follow-up sent' }];
}

function saveRequest(req) {
  const { id, ...rest } = req;
  local('requests', id, rest);
  write(setDoc(ref('requests', id), { ...rest, updatedAt: serverTimestamp() }));
}

export function addRequest(v, today) {
  const r = doc(col('requests'));
  const req = {
    id: r.id, recommenderId: v.recommenderId, applicationId: v.applicationId, status: v.status,
    askedOn: v.status === 'not_asked' ? '' : String(v.askedOn || '').trim(),
    repliedOn: '', agreedOn: '', submittedOn: '', followUps: [], snoozedUntil: '', dismissedStatus: '',
    notes: txt(v.notes, 4000), createdOn: today,
    history: [{ on: today, status: v.status, note: 'Added' }],
  };
  if (v.status === 'agreed') { req.agreedOn = today; req.repliedOn = today; }
  if (v.status === 'declined') req.repliedOn = today;
  if (v.status === 'submitted') req.submittedOn = today;
  if (v.status === 'reminded') req.followUps.push({ on: today, note: 'Follow-up sent' });
  saveRequest(req);
  return r.id;
}

export function updateRequest(id, v, today) {
  const req = structuredClone(findRequest(id));
  req.recommenderId = v.recommenderId;
  req.applicationId = v.applicationId;
  req.notes = txt(v.notes, 4000);
  if (req.status !== v.status) {
    enterStatus(req, v.status, today);
    req.history = [...(req.history || []), { on: today, status: v.status, note: 'Edited' }];
  }
  if (v.status !== 'not_asked') req.askedOn = String(v.askedOn || '').trim();
  saveRequest(req);
}

function change(id, fn) {
  const found = findRequest(id);
  if (!found) return () => {}; // deleted meanwhile (for example on another device)
  const before = snapshotDocs([{ name: 'requests', id }]);
  const req = structuredClone(found);
  fn(req);
  saveRequest(req);
  return undoFrom(before);
}

export const setStatus = (id, status, today, note = '') => change(id, (req) => {
  enterStatus(req, status, today);
  req.history = [...(req.history || []), { on: today, status, note }];
});

/** Record that the student sent an email from the draft screen. */
export const logSent = (id, kind, today, via = '') => change(id, (req) => {
  const tag = via ? ` (${via})` : '';
  if (kind === 'ask') {
    applyStatus(req, 'asked', today);
    req.askedOn = today;
    req.history = [...(req.history || []), { on: today, status: 'asked', note: `Request sent${tag}` }];
  } else if (kind === 'thanks') {
    req.history = [...(req.history || []), { on: today, status: req.status, note: 'Thank-you sent' }];
  } else if (kind === 'outcome') {
    // Sharing how it went is not a follow-up: history only.
    req.history = [...(req.history || []), { on: today, status: req.status, note: 'Outcome shared' }];
  } else {
    req.followUps = [...(req.followUps || []), { on: today, note: kind === 'materials' ? 'Reminder with upload link' : `Follow-up sent${tag}` }];
    if (req.status === 'asked') req.status = 'reminded';
    req.snoozedUntil = '';
    req.dismissedStatus = '';
    req.history = [...(req.history || []), { on: today, status: req.status, note: `Follow-up sent${tag}` }];
  }
});

/** The recommender answered, but not with a yes or a no (a question, say). Stops the reply being flagged again. */
export const markReplied = (id, on) => change(id, (req) => {
  req.repliedOn = on;
  req.history = [...(req.history || []), { on, status: req.status, note: 'Replied, no decision yet' }];
});

export const snooze = (id, days, today) => change(id, (req) => { req.snoozedUntil = addDays(today, days); });
export const unsnooze = (id) => change(id, (req) => { req.snoozedUntil = ''; req.dismissedStatus = ''; });
export const dismiss = (id) => change(id, (req) => { req.dismissedStatus = req.status; });

export function deleteRequest(id) {
  const before = snapshotDocs([{ name: 'requests', id }]);
  local('requests', id, null);
  write(deleteDoc(ref('requests', id)));
  return undoFrom(before);
}

/* ---------- Profile & settings ---------- */
export function saveProfile(patch) {
  const next = { ...store.profile, ...patch, settings: { ...store.profile.settings, ...(patch.settings || {}) } };
  store.profile = next;
  emit();
  write(setDoc(userDoc(), { name: txt(next.name, 120), email: txt(next.email, 320), settings: next.settings, updatedAt: serverTimestamp() }, { merge: true }));
}

/* ---------- Export & delete everything ---------- */
export function exportAll() {
  return {
    app: 'Letterly',
    exportedAt: new Date().toISOString(),
    profile: store.profile,
    recommenders: store.recommenders.map(stripId).map((d, i) => ({ id: store.recommenders[i].id, ...d })),
    applications: store.applications.map(stripId).map((d, i) => ({ id: store.applications[i].id, ...d })),
    requests: store.requests.map(stripId).map((d, i) => ({ id: store.requests[i].id, ...d })),
  };
}

/** Deletes every document the person owns. Call stop() first so no listener recreates the profile.
    Needs a connection: the list of documents comes from the server (the offline cache could be missing
    some), and every batch must be confirmed. Offline it fails fast with code 'unavailable'. */
export async function deleteAllUserData(uid) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw Object.assign(new Error('Offline'), { code: 'unavailable' });
  }
  // Let queued offline edits land first, so none of them recreates a document after we delete it.
  await Promise.race([waitForPendingWrites(db), new Promise((r) => setTimeout(r, 10000))]);
  for (const name of COLS) {
    const snap = await getDocsFromServer(collection(db, 'users', uid, name));
    for (let i = 0; i < snap.docs.length; i += 400) {
      const b = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
      await b.commit();
    }
  }
  await deleteDoc(doc(db, 'users', uid));
}
