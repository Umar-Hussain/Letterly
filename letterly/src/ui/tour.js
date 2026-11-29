// Guided tour: a short spotlight walkthrough of the main screen and the four tabs.
// It starts once for each new account and can be replayed from Account. Whether it has been seen is
// remembered on this device only (a convenience flag, not account data).
import { esc, clamp } from '../lib/util.js';

const KEY = (uid) => `letterly.tour.v1.${uid}`;

/** True when this account has already seen the tour, or when the device can't remember (then we never nag). */
export function tourSeen(uid) {
  try { return localStorage.getItem(KEY(uid)) === '1'; } catch { return true; }
}
export function markTourSeen(uid) {
  try { localStorage.setItem(KEY(uid), '1'); } catch { /* storage blocked: the tour just won't auto-start */ }
}

let active = null;
export const tourActive = () => !!active;
/** Close the tour if it is open (used by the Android back button). Returns true if it was open. */
export function endTour() {
  if (!active) return false;
  active.finish(false);
  return true;
}

/** Each step points at something that is on screen; steps whose target is missing are skipped. */
function buildSteps({ hasData }) {
  return [
    {
      title: 'A one-minute tour',
      body: 'Four quick stops so you know where everything lives. Leave any time, and replay it later from Account.',
      next: 'Start the tour', skip: 'Not now',
    },
    {
      target: '[data-tab="today"]',
      title: 'My requests is home',
      body: 'Whoever needs you most sits at the top, with a plain reason. Everyone else is laid out along your deadlines.',
    },
    {
      variants: [
        { sel: '.next-up', title: 'Start with this one', body: 'The request most at risk, with the reason in plain words. Open it to write the email in one tap, or to snooze it.' },
        { sel: '.calm', title: 'Nothing is urgent', body: 'When no one needs a nudge, you’ll see this. We’ll tell you the moment that changes.' },
        { sel: '.empty-hero', title: 'Your first step', body: 'Add the person who’ll write for you. Letterly takes it from there.' },
      ],
    },
    {
      target: '.runway',
      title: 'Your next six weeks',
      body: 'Each mark is a program deadline. The closer and riskier it is, the louder it looks.',
    },
    {
      target: '[data-tab="people"]',
      title: 'Recommenders',
      body: 'Everyone who might write for you lives here, along with how quickly they usually reply.',
    },
    {
      target: '[data-tab="programs"]',
      title: 'Programs and deadlines',
      body: 'Add each program with its letter deadline. That date drives every suggestion you get.',
    },
    {
      target: '[data-tab="account"]',
      title: 'Account',
      body: 'Reminders, light and dark mode, a download of your data, and this tour whenever you want it again.',
    },
    {
      title: hasData ? 'You’re all set' : 'Ready to begin?',
      body: hasData
        ? 'Update a status whenever someone replies and Letterly keeps the advice current.'
        : 'Start by adding the first person who’ll write a letter for you.',
      last: true,
    },
  ];
}

const visible = (el) => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

/** Finds the element and the wording that apply right now, or null if this step has nothing to show. */
function resolve(step) {
  if (step.variants) {
    for (const v of step.variants) {
      const el = document.querySelector(v.sel);
      if (visible(el)) return { sel: v.sel, title: v.title, body: v.body };
    }
    return null;
  }
  if (!step.target) return { sel: null, title: step.title, body: step.body };
  return visible(document.querySelector(step.target)) ? { sel: step.target, title: step.title, body: step.body } : null;
}

export function startTour({ hasData = false, onAction } = {}) {
  if (active) return;
  const appRoot = document.getElementById('root');
  const opener = document.activeElement;
  const steps = buildSteps({ hasData }).filter((s) => !(s.target || s.variants) || resolve(s));
  if (!steps.length) return;

  const layer = document.createElement('div');
  layer.className = 'tour';
  layer.innerHTML = `
    <div class="tour-hole" aria-hidden="true"></div>
    <section class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" tabindex="-1">
      <p class="tour-count" id="tour-count"></p>
      <h2 id="tour-title"></h2>
      <p id="tour-body"></p>
      <div class="tour-dots" aria-hidden="true">${steps.map(() => '<span></span>').join('')}</div>
      <div class="tour-actions"></div>
    </section>`;
  document.body.append(layer);
  appRoot.inert = true; // the app behind can't be clicked or tabbed into while the tour is open

  const hole = layer.querySelector('.tour-hole');
  const card = layer.querySelector('.tour-card');
  const actions = layer.querySelector('.tour-actions');
  let index = -1;
  let current = null;
  let queued = false;

  const targetEl = () => (current && current.sel ? document.querySelector(current.sel) : null);

  function place() {
    queued = false;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const cardW = Math.min(340, vw - 32);
    card.style.width = `${cardW}px`;
    const el = targetEl();
    if (!el || !visible(el)) {
      layer.classList.add('is-center');
      card.style.left = `${(vw - cardW) / 2}px`;
      card.style.top = `${Math.max(16, (vh - card.offsetHeight) / 2)}px`;
      return;
    }
    layer.classList.remove('is-center');
    const r = el.getBoundingClientRect();
    const pad = 6;
    Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + 2 * pad}px`, height: `${r.height + 2 * pad}px` });
    const ch = card.offsetHeight;
    const gap = 14;
    let top;
    if (r.bottom + pad + gap + ch <= vh - 8) top = r.bottom + pad + gap;
    else if (r.top - pad - gap - ch >= 8) top = r.top - pad - gap - ch;
    else {
      // Target is too tall to sit beside the card: park the card at the bottom and spotlight only the
      // part of the target that stays visible above it, so the card never covers what it describes.
      top = Math.max(8, vh - ch - 8);
      const avail = top - gap - r.top;
      if (avail > 60) hole.style.height = `${Math.min(r.height, avail) + pad}px`;
    }
    card.style.top = `${top}px`;
    card.style.left = `${clamp(r.left + r.width / 2 - cardW / 2, 16, vw - cardW - 16)}px`;
  }
  const replace = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };

  function finish(completed, action) {
    if (!active) return;
    window.removeEventListener('resize', replace);
    window.removeEventListener('scroll', replace, true);
    window.removeEventListener('letterly:painted', replace);
    document.removeEventListener('keydown', onKey, true);
    appRoot.inert = false;
    layer.remove();
    active = null;
    if (action) onAction?.(action);
    else if (opener && opener.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    else document.getElementById('page-title')?.focus({ preventScroll: true });
  }

  function show(i, dir = 1) {
    let r = null;
    while (i >= 0 && i < steps.length) {
      r = resolve(steps[i]);
      if (r) break;
      i += dir;
    }
    if (!r) { finish(true); return; }
    index = i;
    current = r;
    const step = steps[i];
    const last = i === steps.length - 1;

    card.querySelector('#tour-count').textContent = `Step ${i + 1} of ${steps.length}`;
    card.querySelector('#tour-title').textContent = r.title;
    card.querySelector('#tour-body').textContent = r.body;
    layer.querySelectorAll('.tour-dots span').forEach((d, n) => d.classList.toggle('on', n === i));

    const buttons = [];
    if (!last || (last && !hasData)) buttons.push(`<button type="button" class="btn btn-quiet btn-small" data-t="skip">${esc(i === 0 ? (step.skip || 'Skip') : last ? 'Maybe later' : 'Skip tour')}</button>`);
    buttons.push('<span class="tour-spacer"></span>');
    if (i > 0) buttons.push('<button type="button" class="btn btn-secondary btn-small" data-t="back">Back</button>');
    if (last && !hasData) buttons.push('<button type="button" class="btn btn-primary btn-small" data-t="add">Add a recommender</button>');
    else buttons.push(`<button type="button" class="btn btn-primary btn-small" data-t="next">${esc(last ? 'Finish' : (step.next || 'Next'))}</button>`);
    actions.innerHTML = buttons.join('');

    const el = targetEl();
    if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    place();
    card.focus({ preventScroll: true }); // the dialog's title and text are read out on every step
  }

  layer.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    const t = b.dataset.t;
    if (t === 'next') { if (index === steps.length - 1) finish(true); else show(index + 1, 1); }
    else if (t === 'back') show(index - 1, -1);
    else if (t === 'skip') finish(false);
    else if (t === 'add') finish(true, 'add-recommender');
  });

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); finish(false); return; }
    if (e.key === 'ArrowRight' && !e.target.closest?.('input,textarea,select')) { e.preventDefault(); layer.querySelector('[data-t="next"],[data-t="add"]')?.click(); return; }
    if (e.key === 'ArrowLeft' && !e.target.closest?.('input,textarea,select')) { e.preventDefault(); layer.querySelector('[data-t="back"]')?.click(); return; }
    if (e.key === 'Tab') {
      const focusable = [card, ...card.querySelectorAll('button:not([disabled])')];
      const pos = focusable.indexOf(document.activeElement);
      e.preventDefault();
      const next = e.shiftKey ? (pos <= 0 ? focusable.length - 1 : pos - 1) : (pos + 1) % focusable.length;
      focusable[next].focus();
    }
  }

  window.addEventListener('resize', replace);
  window.addEventListener('scroll', replace, true);
  window.addEventListener('letterly:painted', replace);
  document.addEventListener('keydown', onKey, true);
  active = { finish };
  show(0, 1);
}
