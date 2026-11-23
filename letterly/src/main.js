// Letterly app: start-up, auth guard, router and event handling.
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource-variable/bricolage-grotesque';
import './styles/tokens.css';
import './styles/app.css';
import './styles/dashboard.css';
import './styles/settings.css';

import { App } from '@capacitor/app';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { configured, isNative } from './services/firebase.js';
import * as A from './services/auth.js';
import * as D from './services/data.js';
import * as R from './services/reminders.js';
import { isEmail, todayISO, recName, shortName, fmtDay, addDays } from './lib/util.js';
import { rankAll } from './lib/engine.js';
import { buildEmail, mailto } from './lib/emails.js';
import * as C from './ui/components.js';
import { signInView, signUpView, resetView } from './ui/views/auth.js';
import { todayView, todayState, countNeeds } from './ui/views/today.js';
import { letterView, letterFormView } from './ui/views/letter.js';
import { draftView } from './ui/views/draft.js';
import { peopleView, personView, personFormView, programsView, programFormView } from './ui/views/people.js';
import { accountView, howView } from './ui/views/account.js';
import { loadingView, errorView, notFound, notConfiguredView } from './ui/views/states.js';

const root = document.getElementById('root');
let user;               // undefined = still checking, null = signed out
let signingOut = false; // true when the person chose to sign out (so we don't call it "expired")
let notice = '';        // one-time message for the sign-in screen
let currentLive = false;
let notifPerm = 'unsupported';

/* ---------- Theme (applied before anything renders, to avoid a flash) ---------- */
function applyTheme(theme) {
  const t = theme || 'system';
  if (t === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  try { localStorage.setItem('letterly.theme', t); } catch { /* private mode */ }
}
try { applyTheme(localStorage.getItem('letterly.theme')); } catch { applyTheme('system'); }

/* ---------- Router ---------- */
function parse() {
  const raw = (location.hash || '#/').slice(1).split('#')[0];
  const [path, qs = ''] = raw.split('?');
  const params = Object.fromEntries(new URLSearchParams(qs));
  return { parts: path.split('/').filter(Boolean), params };
}

const today = () => todayISO();
const prefs = () => D.store.profile?.settings;

/* ---------- Remembered route (C-07): a deep link opened while signed out comes back after sign-in ---------- */
// Stored as {uid, hash}: uid is the account whose session ended (null for a link opened while signed out),
// so a different account never inherits it (QA-07).
const NEXT_KEY = 'letterly.next';
let lastUid = null;     // uid of the account that was signed in before the current sign-out
function rememberRoute(hash) {
  if (!hash || hash === '#/' || hash === '#') return;
  try { sessionStorage.setItem(NEXT_KEY, JSON.stringify({ uid: lastUid, hash })); } catch { /* storage blocked */ }
}
function takeRememberedRoute(u) {
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(NEXT_KEY) || 'null'); sessionStorage.removeItem(NEXT_KEY); } catch { /* storage blocked or old format */ }
  if (!saved || typeof saved.hash !== 'string') return '';
  if (saved.uid && saved.uid !== u?.uid) return '';
  // A brand-new account has nothing to deep-link to: start on the empty hub (spec 3.2, flow 3).
  const m = u?.metadata;
  if (m?.creationTime && m.creationTime === m.lastSignInTime) return '';
  return /^#\/(?!signin|signup|reset)/.test(saved.hash) ? saved.hash : '';
}
function forgetRoute() {
  try { sessionStorage.removeItem(NEXT_KEY); } catch { /* storage blocked */ }
}
const ctx = () => ({ user, data: D.store, profile: D.store.profile, today: today() });

function appView(r) {
  const [a, b, c] = r.parts;
  if (!a) return { ...todayView(ctx()), tab: 'today', live: true };
  if (a === 'letter') {
    if (b === 'new') return letterFormView(ctx(), null, r.params);
    if (c === 'edit') return letterFormView(ctx(), b, r.params);
    if (c === 'draft') return draftView(ctx(), b, r.params);
    return { ...letterView(ctx(), b), live: true };
  }
  if (a === 'people') {
    if (b === 'new') return personFormView(ctx(), null);
    if (c === 'edit') return personFormView(ctx(), b);
    if (b) return { ...personView(ctx(), b), live: true };
    return { ...peopleView(ctx()), live: true };
  }
  if (a === 'programs') {
    if (b === 'new') return programFormView(ctx(), null);
    if (c === 'edit') return programFormView(ctx(), b);
    return { ...programsView(ctx()), live: true };
  }
  if (a === 'account') return accountView(ctx(), notifPerm);
  if (a === 'how') return howView();
  return notFound();
}

function route(focus = 'title') {
  if (!configured) return paintBare(notConfiguredView());
  const r = parse();
  const authRoute = ['signin', 'signup', 'reset'].includes(r.parts[0]);
  if (user === undefined) return paintSplash();
  if (!user) {
    if (!authRoute) {
      if (!signingOut) rememberRoute(location.hash);
      location.replace('#/signin');
      return;
    }
    const v = r.parts[0] === 'signup' ? signUpView() : r.parts[0] === 'reset' ? resetView(r.params) : signInView(r.params, notice);
    notice = '';
    return paintAuth(v, focus);
  }
