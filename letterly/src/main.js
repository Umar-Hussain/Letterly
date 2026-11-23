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
  if (authRoute) { location.replace(takeRememberedRoute(user) || '#/'); return; }
  let view;
  if (D.store.error) view = errorView(D.store.error);
  else if (D.isLoading()) view = { ...loadingView(), live: true };
  else view = appView(r);
  paintApp(view, focus);
}

window.addEventListener('hashchange', () => route('title'));

/* ---------- Painting ---------- */
function paintSplash() {
  root.innerHTML = `<div class="splash" role="status"><p class="wordmark big"><span class="wordmark-dot" aria-hidden="true"></span>Letterly</p><span class="sr-only">Opening Letterly…</span><span class="spinner lg" aria-hidden="true"></span></div>`;
}

function paintBare(v) {
  root.innerHTML = v.html;
  document.title = 'Letterly';
}

function paintAuth(v, focus) {
  root.innerHTML = v.html;
  document.title = `${v.title} · Letterly`;
  focusAfterPaint(focus);
}

const TABS = [
  ['today', '#/', 'today', 'My requests'],
  ['people', '#/people', 'people', 'Recommenders'],
  ['programs', '#/programs', 'school', 'Programs'],
  ['account', '#/account', 'me', 'Account'],
];

function ensureShell() {
  if (root.querySelector('.app')) return;
  root.innerHTML = `<div class="app">
    <a class="skip" href="#main" data-action="skip">Skip to content</a>
    <header class="topbar"><div class="topbar-in">
      <a class="wordmark" href="#/"><span class="wordmark-dot" aria-hidden="true"></span>Letterly</a>
      <nav class="tabs" aria-label="Main">${TABS.map(([k, href, ic, label]) =>
        `<a href="${href}" data-tab="${k}">${C.icon(ic)}<span>${label}</span>${k === 'today' ? '<span class="badge" hidden></span>' : ''}</a>`).join('')}</nav>
    </div></header>
    <div class="banner-slot" id="banner-slot"></div>
    <main id="main" class="page" tabindex="-1"></main>
  </div>`;
}

/* ---------- Focus after in-place repaints (QA-06): never let focus fall to <body> ---------- */
let pendingFocus = null;   // selector an action asked for after its live repaint
let lastWasLoading = false;
function focusKey(el) {
  if (!el || el === document.body || !el.isConnected) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  if (el.tagName === 'SUMMARY' && el.parentElement?.id) return `#${CSS.escape(el.parentElement.id)} > summary`;
  if (el.dataset?.action) {
    return ['action', 'id', 'status', 'days', 'theme']
      .filter((k) => el.dataset[k] != null)
      .map((k) => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join('');
  }
  const href = el.getAttribute?.('href');
  if (href) return `a[href="${CSS.escape(href)}"]`;
  return null;
}
/** Ask for focus on `sel` after the repaint an action is about to cause (falls back to the h1). */
function focusNext(sel) { pendingFocus = sel; }

function paintApp(view, focus) {
  ensureShell();
  const main = document.getElementById('main');
  // Coming out of the loading skeleton (e.g. right after sign-in): treat it as arriving on a page.
  if (!focus && lastWasLoading && !view.loading) focus = 'title';
  lastWasLoading = !!view.loading;
  if (focus === 'title') pendingFocus = null;
  let restore = null;
  if (!focus) {
    const active = document.activeElement;
    const inMain = active && main.contains(active) && active !== main;
    const lost = !active || active === document.body;
    if (pendingFocus) { restore = pendingFocus; pendingFocus = null; } else if (inMain) restore = focusKey(active) || '#page-title';
    else if (lost) restore = '#page-title';
  }
  const keepScroll = focus !== 'title';
  const y = window.scrollY;
  main.innerHTML = `<div class="page-in${focus === 'title' ? ' enter' : ''}">${view.html}</div>`;
  currentLive = !!view.live;
  document.title = `${view.title} · Letterly`;
  root.querySelectorAll('[data-tab]').forEach((a) => {
    if (a.dataset.tab === (view.tab || '')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  updateBadge();
  updateBanner();
  afterPaint();
  if (keepScroll) window.scrollTo(0, y);
  focusAfterPaint(focus || restore);
}

function focusAfterPaint(focus) {
  if (!focus) return;
  if (focus === 'title' && /[?&]why\b/.test(location.hash)) {
    // "Why this one?": show the explanation itself, not the top of the page (QA-12).
    const why = document.getElementById('why');
    const sum = why?.querySelector('summary');
    if (sum) {
      why.open = true;
      sum.focus({ preventScroll: true });
      why.scrollIntoView({ block: 'start', behavior: 'auto' });
      return;
    }
  }
  if (focus === 'title') {
    window.scrollTo(0, 0);
    document.getElementById('page-title')?.focus({ preventScroll: true });
    return;
  }
  const el = root.querySelector(focus);
  (el || document.getElementById('page-title'))?.focus({ preventScroll: true });
}

function updateBadge() {
  const b = root.querySelector('.badge');
  if (!b || D.isLoading()) return;
  const n = countNeeds(D.store, today(), prefs());
  b.hidden = !n;
  b.textContent = n;
  b.setAttribute('aria-label', n === 1 ? '1 request needs you' : `${n} requests need you`);
}

function updateBanner() {
  const slot = document.getElementById('banner-slot');
  if (!slot) return;
  slot.innerHTML = navigator.onLine ? '' : `<div class="banner" role="status">${C.icon('offline')}<span>You’re offline. Changes are saved on this device and sync when you’re back.</span></div>`;
}
window.addEventListener('online', () => { updateBanner(); C.toast('Back online. Everything is syncing.'); });
window.addEventListener('offline', updateBanner);

function afterPaint() {
  if (root.querySelector('form[data-form="letter"]')) syncLetterForm();
  if (root.querySelector('#draft-form')) snapshotDraft();
}

