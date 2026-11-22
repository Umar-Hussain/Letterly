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
