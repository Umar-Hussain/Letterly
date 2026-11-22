// Security-rules tests for firestore.rules, run against the local Firestore emulator.
//   firebase emulators:start --only auth,firestore --project demo-letterly
//   npm run test:rules
// The documents below mirror exactly what src/services/data.js writes, so a rules change that
// would break the app fails here first. Skipped (not failed) when the emulator isn't running.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  initializeTestEnvironment, assertSucceeds, assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc, setDoc, getDoc, getDocs, deleteDoc, collection, serverTimestamp, writeBatch, Timestamp, updateDoc, setLogLevel,
} from 'firebase/firestore';

setLogLevel('silent'); // refused writes are expected here; keep the output readable

const HOST = process.env.FIRESTORE_HOST || '127.0.0.1';
const PORT = Number(process.env.FIRESTORE_PORT || 8081);
const rulesPath = fileURLToPath(new URL('../firestore.rules', import.meta.url));

let reachable = true;
try { await fetch(`http://${HOST}:${PORT}/`, { signal: AbortSignal.timeout(1500) }); } catch { reachable = false; }
const t = (name, fn) => test(name, { skip: reachable ? false : `Firestore emulator not running on ${HOST}:${PORT}` }, fn);

let env;
before(async () => {
  if (!reachable) return;
  env = await initializeTestEnvironment({
    projectId: 'demo-letterly',
    firestore: { host: HOST, port: PORT, rules: readFileSync(rulesPath, 'utf8') },
  });
});
after(async () => { if (env) await env.cleanup(); });
beforeEach(async () => { if (env) await env.clearFirestore(); });

const alice = () => env.authenticatedContext('alice').firestore();
const bob = () => env.authenticatedContext('bob').firestore();
const anon = () => env.unauthenticatedContext().firestore();

/* ---- Documents shaped like src/services/data.js writes ---- */
const profile = () => ({
  name: 'Alice', email: 'alice@example.com',
  settings: { reminderMode: 'daily', reminderHour: 9, theme: 'system' },
  createdAt: serverTimestamp(),
});
const recommender = () => ({
  name: 'Dr. Sana Khan', title: 'Dr.', salutation: '', email: 'sana@uni.edu', relationship: 'Supervisor',
  courses: 'HCI', notes: '', createdAt: serverTimestamp(),
});
const application = () => ({
  university: 'University of Toronto', program: 'MSc CS', degree: 'Master’s', deadline: '2027-01-15',
  lettersNeeded: 3, portalUrl: 'https://example.edu', notes: '', createdAt: serverTimestamp(),
});
const request = () => ({
  recommenderId: 'rec1', applicationId: 'app1', status: 'asked', askedOn: '2026-11-20',
  repliedOn: '', agreedOn: '', submittedOn: '', followUps: [{ on: '2026-11-25', note: 'Reminder sent' }],
  snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: '2026-11-20',
  history: [{ on: '2026-11-20', status: 'asked', note: 'Added' }], updatedAt: serverTimestamp(),
});
const u = (db, ...p) => doc(db, 'users', ...p);

/* ---- Isolation ---- */
t('signed-out users can read and write nothing', async () => {
  await assertFails(getDoc(u(anon(), 'alice')));
  await assertFails(setDoc(u(anon(), 'alice'), profile()));
  await assertFails(getDocs(collection(anon(), 'users', 'alice', 'requests')));
});

t('owner can create, read, update and delete every collection', async () => {
  const db = alice();
  await assertSucceeds(setDoc(u(db, 'alice'), profile()));
  await assertSucceeds(setDoc(u(db, 'alice', 'recommenders', 'rec1'), recommender()));
  await assertSucceeds(setDoc(u(db, 'alice', 'applications', 'app1'), application()));
  await assertSucceeds(setDoc(u(db, 'alice', 'requests', 'req1'), request()));
  await assertSucceeds(getDoc(u(db, 'alice')));
  await assertSucceeds(getDocs(collection(db, 'users', 'alice', 'requests')));
  for (const [c, id] of [['requests', 'req1'], ['applications', 'app1'], ['recommenders', 'rec1']]) {
    await assertSucceeds(deleteDoc(u(db, 'alice', c, id)));
  }
  await assertSucceeds(deleteDoc(u(db, 'alice')));
});

t('another signed-in user cannot read, write or delete my data', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/alice'), { name: 'Alice' });
    await setDoc(doc(db, 'users/alice/requests/req1'), { status: 'asked' });
  });
  const db = bob();
  await assertFails(getDoc(u(db, 'alice')));
  await assertFails(getDoc(u(db, 'alice', 'requests', 'req1')));
  await assertFails(getDocs(collection(db, 'users', 'alice', 'requests')));
  await assertFails(setDoc(u(db, 'alice', 'requests', 'req2'), request()));
  await assertFails(deleteDoc(u(db, 'alice', 'requests', 'req1')));
  await assertFails(deleteDoc(u(db, 'alice')));
});

t('everything outside users/{uid} is closed', async () => {
  await assertFails(setDoc(doc(alice(), 'public/x'), { a: 1 }));
  await assertFails(getDoc(doc(alice(), 'public/x')));
  await assertFails(setDoc(u(alice(), 'alice', 'secrets', 'x'), { a: 1 }));
});

/* ---- Profile ---- */
t('profile: merge updates from saveProfile pass', async () => {
  const db = alice();
  await assertSucceeds(setDoc(u(db, 'alice'), profile()));
  await assertSucceeds(setDoc(u(db, 'alice'), {
    name: 'Alice B', email: 'alice@example.com',
    settings: { reminderMode: 'off', reminderHour: 18, theme: 'dark' }, updatedAt: serverTimestamp(),
  }, { merge: true }));
});

t('profile: unknown keys and bad settings are refused', async () => {
  const db = alice();
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), isAdmin: true }));
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), name: 'x'.repeat(121) }));
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), settings: { reminderMode: 'hourly' } }));
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), settings: { reminderHour: 25 } }));
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), settings: { theme: 'neon' } }));
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), createdAt: 'yesterday' }));
});

t('profile: reminder preferences (early check-in, one-reminder mode) save as booleans', async () => {
  const db = alice();
  await assertSucceeds(setDoc(u(db, 'alice'), profile()));
  await assertSucceeds(setDoc(u(db, 'alice'), {
    name: 'Alice', email: 'alice@example.com',
    settings: { reminderMode: 'daily', reminderHour: 9, theme: 'system', earlyCheckIn: true, strict: false },
    updatedAt: serverTimestamp(),
  }, { merge: true }));
  await assertSucceeds(setDoc(u(db, 'alice'), { settings: { earlyCheckIn: false, strict: true } }, { merge: true }));
  const snap = await getDoc(u(db, 'alice'));
  const s = snap.data().settings;
  if (s.earlyCheckIn !== false || s.strict !== true || s.reminderMode !== 'daily') throw new Error('settings not merged');
});

t('profile: non-boolean reminder preferences are refused', async () => {
  const db = alice();
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), settings: { earlyCheckIn: 'yes' } }));
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), settings: { strict: 1 } }));
  await assertFails(setDoc(u(db, 'alice'), { ...profile(), settings: { strict: null } }));
});

/* ---- Recommenders ---- */
t('recommenders: app shape passes, updateRecommender merge passes', async () => {
  const db = alice();
  await assertSucceeds(setDoc(u(db, 'alice', 'recommenders', 'rec1'), recommender()));
  const { createdAt, ...fields } = recommender();
  await assertSucceeds(setDoc(u(db, 'alice', 'recommenders', 'rec1'), { ...fields, name: 'Prof. Khan' }, { merge: true }));
});

t('recommenders: empty name, extra keys, oversize notes are refused', async () => {
  const db = alice();
  await assertFails(setDoc(u(db, 'alice', 'recommenders', 'r'), { ...recommender(), name: '' }));
  await assertFails(setDoc(u(db, 'alice', 'recommenders', 'r'), { ...recommender(), owner: 'bob' }));
  await assertFails(setDoc(u(db, 'alice', 'recommenders', 'r'), { ...recommender(), notes: 'x'.repeat(4001) }));
  await assertFails(setDoc(u(db, 'alice', 'recommenders', 'r'), { ...recommender(), email: 42 }));
});

/* ---- Applications ---- */
t('applications: app shape passes', async () => {
  await assertSucceeds(setDoc(u(alice(), 'alice', 'applications', 'a'), application()));
});

t('applications: bad deadline, letters count or keys are refused', async () => {
  const db = alice();
  await assertFails(setDoc(u(db, 'alice', 'applications', 'a'), { ...application(), deadline: '' }));
  await assertFails(setDoc(u(db, 'alice', 'applications', 'a'), { ...application(), deadline: '15/01/2027' }));
  await assertFails(setDoc(u(db, 'alice', 'applications', 'a'), { ...application(), lettersNeeded: 0 }));
  await assertFails(setDoc(u(db, 'alice', 'applications', 'a'), { ...application(), lettersNeeded: 11 }));
  await assertFails(setDoc(u(db, 'alice', 'applications', 'a'), { ...application(), university: '' }));
  await assertFails(setDoc(u(db, 'alice', 'applications', 'a'), { ...application(), hacked: 1 }));
});

/* ---- Requests ---- */
t('requests: every status the app can write passes', async () => {
  const db = alice();
  for (const status of ['not_asked', 'asked', 'reminded', 'agreed', 'submitted', 'declined']) {
    await assertSucceeds(setDoc(u(db, 'alice', 'requests', `r-${status}`), {
      ...request(), status, askedOn: status === 'not_asked' ? '' : '2026-11-20', dismissedStatus: status,
    }));
  }
});

t('requests: bad status, dates, ids, lists and keys are refused', async () => {
  const db = alice();
  const r = (patch) => setDoc(u(db, 'alice', 'requests', 'r'), { ...request(), ...patch });
  await assertFails(r({ status: 'thanked' }));
  await assertFails(r({ askedOn: 'tomorrow' }));
  await assertFails(r({ snoozedUntil: '2026-1-1' }));
  await assertFails(r({ dismissedStatus: 'whatever' }));
  await assertFails(r({ recommenderId: '' }));
  await assertFails(r({ applicationId: 7 }));
  await assertFails(r({ followUps: 'none' }));
  await assertFails(r({ history: Array.from({ length: 501 }, () => ({ on: '2026-11-20' })) }));
  await assertFails(r({ uid: 'bob' }));
  await assertFails(r({ notes: 'x'.repeat(4001) }));
});

t('undo after delete: batch restoring docs with their original createdAt passes', async () => {
  const db = alice();
  await assertSucceeds(setDoc(u(db, 'alice', 'recommenders', 'rec1'), recommender()));
  await assertSucceeds(setDoc(u(db, 'alice', 'requests', 'req1'), request()));
  const b1 = writeBatch(db);
  b1.delete(u(db, 'alice', 'recommenders', 'rec1'));
  b1.delete(u(db, 'alice', 'requests', 'req1'));
  await assertSucceeds(b1.commit());
  const b2 = writeBatch(db);
  b2.set(u(db, 'alice', 'recommenders', 'rec1'), { ...recommender(), createdAt: Timestamp.fromMillis(1764000000000) });
  b2.set(u(db, 'alice', 'requests', 'req1'), request());
  await assertSucceeds(b2.commit());
  // A JSON-copied timestamp (plain map) is refused: data.js must keep real Timestamps.
  await assertFails(setDoc(u(db, 'alice', 'recommenders', 'rec2'), { ...recommender(), createdAt: { seconds: 1, nanoseconds: 0 } }));
});

t('deleteAllUserData: owner can delete everything, leaving nothing behind', async () => {
  const db = alice();
  await setDoc(u(db, 'alice'), profile());
  await setDoc(u(db, 'alice', 'recommenders', 'rec1'), recommender());
  await setDoc(u(db, 'alice', 'applications', 'app1'), application());
  await setDoc(u(db, 'alice', 'requests', 'req1'), request());
  for (const c of ['recommenders', 'applications', 'requests']) {
    const snap = await getDocs(collection(db, 'users', 'alice', c));
    const b = writeBatch(db);
    snap.docs.forEach((x) => b.delete(x.ref));
    await assertSucceeds(b.commit());
  }
  await assertSucceeds(deleteDoc(u(db, 'alice')));
  for (const c of ['recommenders', 'applications', 'requests']) {
    const snap = await getDocs(collection(db, 'users', 'alice', c));
    if (!snap.empty) throw new Error(`${c} not empty`);
  }
});

t('partial update cannot sneak in an unknown key', async () => {
  const db = alice();
  await setDoc(u(db, 'alice', 'requests', 'req1'), request());
  await assertFails(updateDoc(u(db, 'alice', 'requests', 'req1'), { shared: true }));
  await assertSucceeds(updateDoc(u(db, 'alice', 'requests', 'req1'), { snoozedUntil: '2026-12-01' }));
});
