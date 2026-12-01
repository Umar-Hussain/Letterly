// Letterly app: start-up, auth guard, router and event handling.
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource-variable/bricolage-grotesque';
import './styles/tokens.css';
import './styles/app.css';
import './styles/dashboard.css';
import './styles/settings.css';
import './styles/tour.css';

import { App } from '@capacitor/app';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { configured, isNative } from './services/firebase.js';
import * as A from './services/auth.js';
import * as D from './services/data.js';
import * as R from './services/reminders.js';
import * as M from './services/inbox.js';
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
import { resolveTheme, markThemeChosen } from './lib/theme.js';
import { startTour, tourSeen, markTourSeen, tourActive, endTour } from './ui/tour.js';

const root = document.getElementById('root');
let user;               // undefined = still checking, null = signed out
let signingOut = false; // true when the person chose to sign out (so we don't call it "expired")
let notice = '';        // one-time message for the sign-in screen
let currentLive = false;
let notifPerm = 'unsupported';

/* ---------- Theme (applied before anything renders, to avoid a flash) ---------- */
function applyTheme(theme) {
  const t = resolveTheme(theme);
  if (t === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  try { localStorage.setItem('letterly.theme', theme || 'light'); } catch { /* private mode */ }
}
try { applyTheme(localStorage.getItem('letterly.theme')); } catch { applyTheme('light'); }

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
const ctx = () => ({ user, data: D.store, profile: D.store.profile, today: today(), mail: M.inbox });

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
  root.innerHTML = `<div class="splash" role="status"><p class="wordmark big">${C.brandMark()}Letterly</p><span class="sr-only">Opening Letterly…</span><span class="spinner lg" aria-hidden="true"></span></div>`;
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
      <a class="wordmark" href="#/">${C.brandMark()}Letterly</a>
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
  window.dispatchEvent(new Event('letterly:painted')); // lets an open tour re-place itself
  maybeAutoTour(view);
}

/* ---------- Guided tour: once for each new account, replayable from Account ---------- */
let tourTimer = null;
function beginTour() {
  if (!user || tourActive()) return;
  markTourSeen(user.uid); // marked on start, so leaving halfway never brings it back unasked
  startTour({
    hasData: D.store.requests.length > 0,
    onAction: (what) => { if (what === 'add-recommender') location.hash = '#/people/new'; },
  });
}
function maybeAutoTour(view) {
  if (!user || view.loading || D.isLoading() || tourActive() || tourTimer) return;
  if (view.tab !== 'today' || parse().parts.length || tourSeen(user.uid)) return;
  tourTimer = setTimeout(() => {
    tourTimer = null;
    const h = location.hash;
    if (user && (h === '' || h === '#/' || h === '#') && !D.isLoading()) beginTour();
  }, 900);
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

/* ---------- Auth & data wiring ---------- */
if (configured) {
  A.watchAuth((u) => {
    if (u) {
      user = u;
      signingOut = false;
      D.start(u);
      M.initInbox(u.uid);
      route();
    } else {
      if (user && !signingOut) notice = 'You were signed out. Sign in again to pick up where you left off.';
      if (user) lastUid = user.uid;
      user = null;
      document.getElementById('toasts').innerHTML = '';
      D.stop();
      M.resetInbox();
      root.innerHTML = '';
      route();
      signingOut = false; // later deep links while signed out are remembered again
    }
  });
  D.onChange(() => {
    if (!user) return;
    if (D.store.profile) applyTheme(D.store.profile.settings.theme);
    if (currentLive) route(null);
    else { updateBadge(); }
    scheduleReminders();
    autoSync();
  });
  M.onInboxChange(() => {
    if (user && (currentLive || location.hash.startsWith('#/account'))) route(null);
  });
  D.onWriteError((err) => {
    C.toast(err?.code === 'permission-denied' || err?.code === 'unauthenticated'
      ? 'That change wasn’t saved because your session ran out. Please sign in again.'
      : 'That change didn’t save. Check your connection and try again.', { kind: 'error' });
  });
} else {
  route();
}

/* Email sync: runs when the app has its data and when it comes back to the front, at most every 5 minutes. */
let autoAt = 0;
async function autoSync(force = false) {
  if (!user || D.isLoading() || !M.inbox.on) return;
  if (!force && Date.now() - autoAt < 5 * 60 * 1000) return;
  autoAt = Date.now();
  const r = await M.syncInbox({ today: today() });
  if (r?.changed) C.undoToast(r.message, r.undo);
}

let remTimer;
function scheduleReminders() {
  clearTimeout(remTimer);
  remTimer = setTimeout(() => {
    if (user && !D.isLoading()) R.reschedule(D.store, D.store.profile, today());
  }, 1200);
}

if (isNative) {
  R.permission().then((p) => { notifPerm = p; });
  R.onTap((hash) => { location.hash = hash; });
  App.addListener('backButton', () => {
    if (endTour()) return; // back closes an open tour first
    const h = location.hash || '#/';
    if (h === '#/' || h === '#/signin' || h === '') App.exitApp();
    else history.back();
  });
  App.addListener('appStateChange', ({ isActive }) => { if (isActive && user) { route(null); scheduleReminders(); autoSync(); } });
}

/* ---------- Letter form helpers ---------- */
function syncLetterForm() {
  const f = root.querySelector('form[data-form="letter"]');
  f.querySelector('#new-rec').hidden = f.querySelector('#recommenderId').value !== '__new';
  f.querySelector('#new-app').hidden = f.querySelector('#applicationId').value !== '__new';
  f.querySelector('#asked-wrap').hidden = f.querySelector('#status').value === 'not_asked';
}

/* ---------- Draft helpers ---------- */
let prevDraft = null;
const val = (id) => document.getElementById(id);
function draftControls() {
  return { kind: val('kind').value, tone: val('tone').value, mentionDeadline: val('mentionDeadline').checked, offerMaterials: val('offerMaterials').checked, easyOut: val('easyOut').checked };
}
function snapshotDraft() { prevDraft = draftControls(); }
function restoreDraft() {
  if (!prevDraft) return;
  val('kind').value = prevDraft.kind; val('tone').value = prevDraft.tone;
  ['mentionDeadline', 'offerMaterials', 'easyOut'].forEach((k) => { val(k).checked = prevDraft[k]; });
}
function draftCtx() {
  const id = val('draft-form').dataset.id;
  const req = D.findRequest(id);
  return { req, rec: D.findRecommender(req.recommenderId), app: D.findApplication(req.applicationId) };
}
function updateMailto() {
  const { rec } = draftCtx();
  val('mailto-link').href = mailto(rec.email, val('subject').value, val('body').value);
}
function regenerate() {
  const c = draftCtx();
  const d = buildEmail({ ...draftControls(), student: D.store.profile, ...c });
  val('subject').value = d.subject;
  val('body').value = d.body;
  val('body').dataset.dirty = '';
  snapshotDraft();
  updateMailto();
}

/* ---------- Export ---------- */
async function exportData() {
  const text = JSON.stringify(D.exportAll(), null, 2);
  const name = `letterly-${today()}.json`;
  if (isNative) {
    try {
      const res = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: 'Your Letterly data', url: res.uri, dialogTitle: 'Save or send your data' });
    } catch (e) {
      if (!/cancel/i.test(e?.message || '')) C.toast('We couldn’t create the file. Please try again.', { kind: 'error' });
    }
    return;
  }
  C.downloadFile(name, text);
  C.toast('Your data is downloading.');
}

/* ---------- Clicks ---------- */
document.addEventListener('click', async (ev) => {
  const focusLink = ev.target.closest('[data-focus]');
  if (focusLink) { ev.preventDefault(); document.getElementById(focusLink.dataset.focus)?.focus(); return; }
  const el = ev.target.closest('[data-action]');
  if (!el || el.tagName === 'INPUT') return;
  const a = el.dataset.action;
  const id = el.dataset.id;

  switch (a) {
    case 'skip': ev.preventDefault(); document.getElementById('main')?.focus(); return;
    case 'toggle-password': {
      const input = document.getElementById(el.dataset.target);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      el.textContent = show ? 'Hide' : 'Show';
      el.setAttribute('aria-pressed', String(show));
      el.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      return;
    }
    case 'google': {
      const form = root.querySelector('form');
      C.busy(el, true, 'Opening Google…');
      try { await A.signInWithGoogle(); }
      catch (e) { if (!A.isCancel(e)) C.formMessage(form, A.authMessage(e)); }
      finally { C.busy(el, false); }
      return;
    }
    case 'snooze': {
      const days = Number(el.dataset.days);
      const back = `[data-action="snooze"][data-id="${CSS.escape(id)}"][data-days="${days}"]`;
      focusNext(`[data-action="unsnooze"][data-id="${CSS.escape(id)}"]`);
      const undo = D.snooze(id, days, today());
      C.undoToast(`Okay, we’ll bring it back on ${fmtDay(addDays(today(), days))}.`, () => { focusNext(back); undo(); });
      return;
    }
    case 'dismiss': {
      const back = `[data-action="dismiss"][data-id="${CSS.escape(id)}"]`;
      focusNext(`[data-action="unsnooze"][data-id="${CSS.escape(id)}"]`);
      const undo = D.dismiss(id);
      C.undoToast('Hidden. It comes back if the status changes.', () => { focusNext(back); undo(); });
      return;
    }
    case 'unsnooze':
      focusNext(`[data-action="snooze"][data-id="${CSS.escape(id)}"]`);
      D.unsnooze(id); C.toast('The suggestion is back.'); return;
    case 'set-status': {
      const req = D.findRequest(id);
      const st = el.dataset.status;
      if (req.status === st) return;
      const rec = D.findRecommender(req.recommenderId);
      const undo = D.setStatus(id, st, today());
      if (st === 'submitted') {
        C.stampMoment(shortName(rec));
        // Undo stays one tap away on the stepper; the toast offers the next kind thing to do ([2.17]).
        C.toast(`That’s ${shortName(rec)}’s letter in. One less thing to carry.`, {
          action: { label: 'Write a thank-you', run: () => { location.hash = `#/letter/${id}/draft?kind=thanks`; } },
        });
      } else {
        C.undoToast(`Marked as “${C.statusLabel(st)}”.`, undo);
      }
      setTimeout(() => root.querySelector(`[data-action="set-status"][data-status="${st}"]`)?.focus(), 50);
      return;
    }
    case 'delete-letter': {
      const req = D.findRequest(id);
      if (!req) return;
      const ok = await C.confirmDialog({
        title: 'Delete this request?',
        message: 'Its history and follow-ups go too. You can undo straight after.',
        confirm: 'Delete request', cancel: 'Keep it', danger: true,
      });
      if (!ok) return;
      const who = shortName(D.findRecommender(req.recommenderId));
      const undo = D.deleteRequest(id);
      location.hash = '#/';
      C.undoToast(`Deleted the request from ${who}.`, undo);
      return;
    }
    case 'delete-person':
    case 'delete-program': {
      const person = a === 'delete-person';
      const name = person ? recName(D.findRecommender(id)) : D.findApplication(id).program;
      const n = D.store.requests.filter((q) => (person ? q.recommenderId : q.applicationId) === id).length;
      const ok = await C.confirmDialog({
        title: `Remove ${name}?`,
        message: n ? `${n === 1 ? 'One request' : `${n} requests`} will be removed too. You can undo this straight after.` : 'You can undo this straight after.',
        confirm: 'Remove', cancel: 'Keep', danger: true,
      });
      if (!ok) return;
      const undo = person ? D.deleteRecommender(id) : D.deleteApplication(id);
      location.hash = person ? '#/people' : '#/programs';
      C.undoToast(`Removed ${name}.`, undo);
      return;
    }
    case 'fill-today': { const t = document.getElementById(el.dataset.target); t.value = today(); t.focus(); return; }
    case 'copy-draft': {
      const ok = await C.copyText(`Subject: ${val('subject').value}\n\n${val('body').value}`);
      C.toast(ok ? 'Copied. Paste it into a new email.' : 'Couldn’t copy automatically. Select the text and copy it.', { kind: ok ? '' : 'error' });
      return;
    }
    case 'log-sent': {
      const kind = val('kind').value;
      const { rec } = draftCtx();
      const undo = D.logSent(id, kind, today());
      location.hash = `#/letter/${id}`;
      let msg;
      if (kind === 'ask') msg = `Request to ${shortName(rec)} logged. We’ll tell you when to check in.`;
      else if (kind === 'thanks') msg = 'Thank-you logged. Lovely touch.';
      else if (kind === 'outcome') msg = 'Logged. Nice to keep them posted.';
      else {
        const next = rankAll(D.store, today(), prefs()).find((i) => i.req.id === id)?.nextCheck;
        msg = `Follow-up to ${shortName(rec)} logged.${next ? ` Next check: ${fmtDay(next)}.` : ' We’ll tell you when to check in.'}`;
      }
      C.undoToast(msg, undo);
      return;
    }
    case 'theme': if (el.dataset.theme === 'system') markThemeChosen(); D.saveProfile({ settings: { theme: el.dataset.theme } }); applyTheme(el.dataset.theme); route(`[data-theme="${el.dataset.theme}"]`); return;
    case 'start-tour': {
      if (!user || tourActive()) return;
      if (location.hash !== '#/' && location.hash !== '') location.hash = '#/';
      setTimeout(beginTour, 500); // wait for My requests to paint so the tour has something to point at
      return;
    }
    case 'export': exportData(); return;
    case 'mail-connect':
    case 'mail-sync': {
      const r = await M.syncInbox({ interactive: a === 'mail-connect' || M.inbox.status === 'needs-consent', today: today() });
      autoAt = Date.now();
      if (r?.changed) C.undoToast(r.message, r.undo);
      else if (r) C.toast('Checked your email. Everything is already up to date.');
      else if (M.inbox.note) C.toast(M.inbox.note, { kind: 'error' });
      route('#mail-h');
      return;
    }
    case 'mail-disconnect': M.disconnectInbox(); C.toast('Email sync is off. Nothing already recorded was changed.'); route('#mail-h'); return;
    case 'mail-resolve': {
      const item = M.inbox.review.find((x) => x.key === el.dataset.key);
      if (!item) return;
      const choice = el.dataset.choice;
      const undos = [];
      if (item.type === 'replied') {
        const ids = choice === 'submitted' ? [...item.requestIds, ...(item.agreedIds || [])] : item.requestIds;
        for (const rid of ids) {
          if (choice === 'agreed' || choice === 'declined' || choice === 'submitted') undos.push(D.setStatus(rid, choice, item.on));
          else if (choice === 'question') undos.push(D.markReplied(rid, item.on));
        }
      } else if (item.type === 'which' && choice !== 'none') {
        for (const rid of choice === 'all' ? item.requestIds : [choice]) undos.push(D.logSent(rid, 'ask', item.on, 'from Gmail'));
      }
      M.dismissReview(item.key);
      if (undos.length) C.undoToast('Updated from your email.', () => undos.forEach((u) => u && u()));
      return;
    }
    case 'allow-notifications': {
      notifPerm = await R.askPermission();
      C.toast(notifPerm === 'granted' ? 'Notifications are on. We’ll only ping you when it matters.' : 'Notifications stay off. You can turn them on later in your phone’s settings.');
      scheduleReminders();
      route('#rem-h');
      return;
    }
    case 'retry': D.retry(user); route(); return;
    case 'signout': {
      signingOut = true;
      forgetRoute();
      await R.cancelAll();
      await A.signOut();
      notice = 'You’re signed out. See you soon.';
      return;
    }
    case 'delete-account': deleteAccountFlow(); return;
    default:
  }
});

document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.dataset.action === 'only-mine') { todayState.onlyMine = t.checked; route('[data-action="only-mine"]'); return; }
  if (['recommenderId', 'applicationId', 'status'].includes(t.id) && t.closest('form[data-form="letter"]')) { syncLetterForm(); return; }
  if (t.closest('#draft-form') && ['kind', 'tone', 'mentionDeadline', 'offerMaterials', 'easyOut'].includes(t.id)) {
    if (val('body').dataset.dirty === '1') {
      const ok = await C.confirmDialog({ title: 'Replace your edits?', message: 'Changing this rewrites the draft, and your edits will be lost.', confirm: 'Rewrite it', cancel: 'Keep my edits' });
      if (ok) regenerate(); else restoreDraft();
    } else regenerate();
  }
});

document.addEventListener('input', (ev) => {
  if ((ev.target.id === 'body' || ev.target.id === 'subject') && ev.target.closest('#draft-form')) {
    val('body').dataset.dirty = '1';
    updateMailto();
  }
});

/* ---------- Delete account ---------- */
async function deleteAccountFlow() {
  const ok = await C.confirmDialog({
    title: 'Delete your account?',
    message: 'Everything in Letterly will be erased for good: your requests, recommenders and programs. This can’t be undone.',
    confirm: 'Yes, delete everything', cancel: 'Keep my account', danger: true,
  });
  if (!ok) return;
  const pw = A.providerOf(user) === 'password';
  const confirmed = await C.formDialog({
    title: 'Confirm it’s you',
    render: () => `<p>${pw ? 'Enter your password to delete your account.' : 'Sign in with Google once more to delete your account.'}</p>
      ${pw ? C.field({ id: 'confirm-pw', label: 'Password', type: 'password', autocomplete: 'current-password' }) : ''}
      <div class="actions"><button value="cancel" class="btn btn-quiet">Cancel</button>
      <button value="ok" class="btn btn-danger">${pw ? 'Delete my account' : 'Continue with Google'}</button></div>`,
    onSubmit: async (form) => {
      const btn = form.querySelector('button[value="ok"]');
      if (pw && !form.querySelector('#confirm-pw').value) { C.showErrors(form, { 'confirm-pw': 'Enter your password.' }); return false; }
      C.busy(btn, true, 'Checking…');
      try { await A.reauthenticate(user, pw ? form.querySelector('#confirm-pw').value : ''); return true; }
      catch (e) { if (!A.isCancel(e)) C.formMessage(form, A.authMessage(e)); return false; }
      finally { C.busy(btn, false); }
    },
  });
  if (!confirmed) return;
  C.toast('Deleting your account. This takes a few seconds…', { persist: true });
  const u = user;
  try {
    D.stop();
    await D.deleteAllUserData(u.uid);
    await R.cancelAll();
    signingOut = true;
    // Set before deleting: the sign-out event fires during deleteAccount and shows this message.
    notice = 'Your account and everything in it has been deleted. Good luck with your applications.';
    await A.deleteAccount(u);
    try { localStorage.removeItem('letterly.theme'); } catch { /* ignore */ }
  } catch (e) {
    notice = '';
    signingOut = false;
    C.toast(e?.code?.startsWith('auth/') ? A.authMessage(e) : 'We couldn’t finish deleting your account. Check your connection and try again.', { kind: 'error' });
    if (user) { D.start(user); route(); }
  }
}

/* ---------- Form submits ---------- */
document.addEventListener('submit', async (ev) => {
  const f = ev.target.closest('form[data-form]');
  if (!f) return;
  ev.preventDefault();
  const v = C.readForm(f);
  const btn = ev.submitter;

  switch (f.dataset.form) {
    case 'draft': return;

    case 'signin': {
      const e = {};
      if (!v.email.trim()) e.email = 'Enter your email.'; else if (!isEmail(v.email)) e.email = 'That email doesn’t look quite right.';
      if (!v.password) e.password = 'Enter your password.';
      if (Object.keys(e).length) return C.showErrors(f, e);
      C.busy(btn, true, 'Signing in…');
      try { await A.signIn(v.email, v.password); }
      catch (err) { C.busy(btn, false); C.formMessage(f, A.authMessage(err)); }
      return;
    }
    case 'signup': {
      const e = {};
      if (!v.name.trim()) e.name = 'Add your name so we can sign your drafts.';
      if (!v.email.trim()) e.email = 'Enter your email.'; else if (!isEmail(v.email)) e.email = 'That email doesn’t look quite right.';
      if (v.password.length < 8) e.password = 'Use at least 8 characters.';
      if (Object.keys(e).length) return C.showErrors(f, e);
      C.busy(btn, true, 'Creating your account…');
      forgetRoute(); // a new account starts on the empty hub, never someone else's remembered page
      try { await A.signUp(v.name, v.email, v.password); }
      catch (err) {
        C.busy(btn, false);
        const msg = A.authMessage(err);
        C.formMessage(f, err?.code === 'auth/email-already-in-use'
          ? `${msg} <a href="#/signin?email=${encodeURIComponent(v.email.trim())}">Go to sign in</a>` : msg);
      }
      return;
    }
    case 'reset': {
      if (!isEmail(v.email)) return C.showErrors(f, { email: v.email.trim() ? 'That email doesn’t look quite right.' : 'Enter your email.' });
      C.busy(btn, true, 'Sending…');
      try {
        await A.resetPassword(v.email);
        location.hash = `#/reset?sent=${encodeURIComponent(v.email.trim())}`;
      } catch (err) {
        C.busy(btn, false);
        // Don't reveal whether an account exists; only report real problems.
        if (err?.code === 'auth/user-not-found') location.hash = `#/reset?sent=${encodeURIComponent(v.email.trim())}`;
        else C.formMessage(f, A.authMessage(err));
      }
      return;
    }

    case 'letter': {
      const editId = f.dataset.id;
      const newRec = v.recommenderId === '__new';
      const newApp = v.applicationId === '__new';
      const e = {};
      if (newRec) {
        const re = D.validateRecommender({ name: v.nr_name, email: v.nr_email });
        if (re.name) e.nr_name = re.name;
        if (re.email) e.nr_email = re.email;
      }
      if (newApp) {
        const ae = D.validateApplication({ university: v.na_university, program: v.na_program, deadline: v.na_deadline, lettersNeeded: '' });
        if (ae.university) e.na_university = ae.university;
        if (ae.program) e.na_program = ae.program;
        if (ae.deadline) e.na_deadline = ae.deadline;
      }
      const input = { recommenderId: v.recommenderId, applicationId: v.applicationId, status: v.status, askedOn: v.askedOn, notes: v.notes, newRecommender: newRec, newApplication: newApp };
      Object.assign(e, D.validateRequest(input, editId || null, today()));
      if (Object.keys(e).length) return C.showErrors(f, e);
      if (newRec) input.recommenderId = D.addRecommender({ name: v.nr_name, title: v.nr_title, email: v.nr_email });
      if (newApp) input.applicationId = D.addApplication({ university: v.na_university, program: v.na_program, degree: v.na_degree, deadline: v.na_deadline, lettersNeeded: 3 });
      const id = editId ? (D.updateRequest(editId, input, today()), editId) : D.addRequest(input, today());
      const who = newRec ? `${v.nr_title ? v.nr_title + ' ' : ''}${v.nr_name.trim()}` : recName(D.findRecommender(input.recommenderId));
      if (btn?.dataset.intent === 'another') {
        location.hash = `#/letter/new?app=${encodeURIComponent(input.applicationId)}&n=${Date.now()}`;
        C.toast(`Saved ${who}’s request. Next one?`);
      } else {
        location.hash = editId ? `#/letter/${id}` : '#/';
        C.toast(editId ? 'Changes saved.' : `Saved. ${who} is on your timeline.`);
      }
      return;
    }

    case 'person': {
      const e = D.validateRecommender(v);
      if (Object.keys(e).length) return C.showErrors(f, e);
      const id = f.dataset.id ? (D.updateRecommender(f.dataset.id, v), f.dataset.id) : D.addRecommender(v);
      const first = !f.dataset.id && D.store.requests.length === 0;
      location.hash = first ? `#/letter/new?rec=${encodeURIComponent(id)}` : `#/people/${id}`;
      C.toast(first ? `${recName(v)} is saved. Now, which program are they writing for?` : 'Saved.');
      return;
    }

    case 'program': {
      const e = D.validateApplication(v);
      if (Object.keys(e).length) return C.showErrors(f, e);
      if (f.dataset.id) D.updateApplication(f.dataset.id, v); else D.addApplication(v);
      location.hash = '#/programs';
      C.toast(`${v.program.trim()} saved.`);
      return;
    }

    case 'profile': {
      if (!(v.pname || '').trim()) return C.showErrors(f, { pname: 'Add your name so we can sign your drafts.' });
      C.clearErrors(f);
      D.saveProfile({ name: v.pname.trim() });
      C.toast('Saved. Your drafts will be signed with this name.');
      return;
    }

    case 'reminders': {
      D.saveProfile({ settings: {
        reminderMode: v.reminderMode || 'daily',
        ...(v.reminderHour ? { reminderHour: Number(v.reminderHour) } : {}),
        earlyCheckIn: v.earlyCheckIn === 'on',
        strict: v.strict === 'on',
      } });
      if (isNative && v.reminderMode !== 'off' && notifPerm !== 'granted') notifPerm = await R.askPermission();
      scheduleReminders();
      C.toast(v.reminderMode === 'off' ? 'Reminders are off. My requests will still show what needs you.' : 'Reminder settings saved.');
      return;
    }
    default:
  }
});
