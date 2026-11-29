// Fills ONE existing Letterly account with realistic letters, for demos and usability tests.
// It is not part of the app and never runs on its own.
//
//   node scripts/seed.mjs --email you@example.com --password "your-password"
//   node scripts/seed.mjs --email you@example.com --password "..." --emulator   (local emulators)
//   add --reset to clear that account's letters, recommenders and programs first
//
// Dates are relative to today, so the timeline always looks current.
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, collection, doc, getDocs, writeBatch, setDoc, serverTimestamp } from 'firebase/firestore';
import { firebaseConfig } from '../src/firebase-config.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(`--${k}`); return i > -1 ? args[i + 1] : undefined; };
const flag = (k) => args.includes(`--${k}`);
const email = opt('email');
const password = opt('password');
const emulator = flag('emulator');
if (!email || !password) {
  console.error('Usage: node scripts/seed.mjs --email <email> --password <password> [--emulator] [--reset]');
  process.exit(1);
}
const config = emulator ? { apiKey: 'emulator', projectId: 'demo-letterly', appId: 'emulator', authDomain: 'demo-letterly.firebaseapp.com' } : firebaseConfig;
if (!config) { console.error('Add your Firebase keys to src/firebase-config.js first (see SETUP.md).'); process.exit(1); }

const app = initializeApp(config);
const auth = getAuth(app);
const db = getFirestore(app);
if (emulator) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8081); }

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const d = (n) => { const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };

const { user } = await signInWithEmailAndPassword(auth, email, password);
const uid = user.uid;
const col = (n) => collection(db, 'users', uid, n);

if (flag('reset')) {
  for (const n of ['recommenders', 'applications', 'requests']) {
    const snap = await getDocs(col(n));
    const b = writeBatch(db);
    snap.docs.forEach((x) => b.delete(x.ref));
    await b.commit();
  }
  console.log('Cleared existing letters, recommenders and programs.');
}

const recs = {
  khan: { name: 'Sana Khan', title: 'Dr.', salutation: '', email: 'sana.khan@nu.edu.pk', relationship: 'Final-year project supervisor', courses: 'Applied Human-Computer Interaction; Software Engineering', notes: 'Prefers a one-page summary of each program.' },
  okafor: { name: 'Daniel Okafor', title: 'Prof.', salutation: '', email: 'd.okafor@nu.edu.pk', relationship: 'Algorithms instructor', courses: 'Design and Analysis of Algorithms', notes: '' },
  tan: { name: 'Mei Lin Tan', title: 'Dr.', salutation: '', email: 'meilin.tan@nu.edu.pk', relationship: 'Research lab lead', courses: 'Machine Learning', notes: 'Away at a conference in the first week of next month.' },
  rossi: { name: 'Elena Rossi', title: 'Dr.', salutation: '', email: 'elena.rossi@nu.edu.pk', relationship: 'Thesis committee member', courses: 'Human Factors and Usability', notes: 'Replies fastest to short, specific emails.' },
  herrera: { name: 'Tomás Herrera', title: 'Mr.', salutation: '', email: 'tomas.herrera@arbisoft.com', relationship: 'Internship manager', courses: '', notes: '' },
};
const apps = {
  toronto: { university: 'University of Toronto', program: 'MSc Computer Science', degree: 'Master’s', deadline: d(12), lettersNeeded: 3, portalUrl: 'https://sgs.calendar.utoronto.ca', notes: '' },
  edinburgh: { university: 'University of Edinburgh', program: 'MSc Design Informatics', degree: 'Master’s', deadline: d(6), lettersNeeded: 2, portalUrl: '', notes: '' },
  tudelft: { university: 'TU Delft', program: 'MSc Interaction Design', degree: 'Master’s', deadline: d(19), lettersNeeded: 2, portalUrl: '', notes: '' },
  cmu: { university: 'Carnegie Mellon University', program: 'Master of Human-Computer Interaction', degree: 'Master’s', deadline: d(27), lettersNeeded: 3, portalUrl: '', notes: '' },
  eth: { university: 'ETH Zürich', program: 'PhD Computer Science', degree: 'PhD', deadline: d(41), lettersNeeded: 3, portalUrl: '', notes: 'Direct doctorate track.' },
};
const req = (recommenderId, applicationId, status, extra = {}) => ({
  recommenderId, applicationId, status, askedOn: '', repliedOn: '', agreedOn: '', submittedOn: '',
  followUps: [], snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: d(-21), history: [], ...extra,
});

const ids = {};
for (const [k, v] of Object.entries(recs)) { const r = doc(col('recommenders')); ids[k] = r.id; await setDoc(r, { ...v, createdAt: serverTimestamp() }); }
for (const [k, v] of Object.entries(apps)) { const r = doc(col('applications')); ids[k] = r.id; await setDoc(r, { ...v, createdAt: serverTimestamp() }); }

const letters = [
  req(ids.khan, ids.toronto, 'asked', { askedOn: d(-9), history: [{ on: d(-9), status: 'asked', note: 'Request sent' }] }),
  req(ids.okafor, ids.toronto, 'agreed', { askedOn: d(-14), repliedOn: d(-12), agreedOn: d(-12), history: [{ on: d(-14), status: 'asked', note: 'Request sent' }, { on: d(-12), status: 'agreed', note: 'Said yes in office hours' }] }),
  req(ids.tan, ids.toronto, 'reminded', { askedOn: d(-10), followUps: [{ on: d(-2), note: 'Follow-up sent' }], history: [{ on: d(-10), status: 'asked', note: 'Request sent' }, { on: d(-2), status: 'reminded', note: 'Follow-up sent' }] }),
  req(ids.okafor, ids.edinburgh, 'asked', { askedOn: d(-5), history: [{ on: d(-5), status: 'asked', note: 'Request sent' }] }),
  req(ids.tan, ids.edinburgh, 'submitted', { askedOn: d(-20), repliedOn: d(-18), agreedOn: d(-18), submittedOn: d(-1), history: [{ on: d(-20), status: 'asked', note: 'Request sent' }, { on: d(-18), status: 'agreed', note: 'Said yes' }, { on: d(-1), status: 'submitted', note: 'Portal shows received' }] }),
  req(ids.khan, ids.tudelft, 'not_asked', { history: [{ on: d(-3), status: 'not_asked', note: 'Added' }] }),
  req(ids.herrera, ids.tudelft, 'declined', { askedOn: d(-6), repliedOn: d(-1), notes: 'Company policy: no academic references.', history: [{ on: d(-6), status: 'asked', note: 'Request sent' }, { on: d(-1), status: 'declined', note: 'Replied: company policy' }] }),
  req(ids.khan, ids.eth, 'not_asked', { history: [{ on: d(-3), status: 'not_asked', note: 'Added' }] }),
  req(ids.rossi, ids.cmu, 'asked', { askedOn: d(-16), history: [{ on: d(-16), status: 'asked', note: 'Request sent' }] }),
  req(ids.khan, ids.cmu, 'agreed', { askedOn: d(-8), repliedOn: d(-7), agreedOn: d(-7), history: [{ on: d(-8), status: 'asked', note: 'Request sent' }, { on: d(-7), status: 'agreed', note: 'Said yes' }] }),
  req(ids.okafor, ids.cmu, 'not_asked', { history: [{ on: d(-2), status: 'not_asked', note: 'Added' }] }),
  req(ids.rossi, ids.eth, 'asked', { askedOn: d(-4), history: [{ on: d(-4), status: 'asked', note: 'Request sent' }] }),
];
for (const l of letters) await setDoc(doc(col('requests')), { ...l, updatedAt: serverTimestamp() });

console.log(`Seeded ${Object.keys(recs).length} recommenders, ${Object.keys(apps).length} programs and ${letters.length} letters for ${email}.`);
process.exit(0);
