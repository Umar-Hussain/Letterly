// "My requests": the hub. Overall progress first, then the one request most at risk, then every
// request laid out along the calendar so deadlines, not a flat list, drive what you see.
import { esc, dayOfMonth, monthShort, fmtDay, firstName, recName, diffDays, isValidDate, plural } from '../../lib/util.js';
import { rankAll, nudges } from '../../lib/engine.js';
import { icon, statusChip, riskChip } from '../components.js';

export const todayState = { onlyMine: false };

const prefsOf = (ctx) => ctx?.profile?.settings || {};

function greeting(name) {
  const h = new Date().getHours();
  const part = h < 5 ? 'Hello' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const n = firstName(name);
  return n ? `${part}, ${n}.` : `${part}.`;
}

function summary(needs) {
  if (!needs) return 'Nothing needs you today. We’ll tell you when it’s time.';
  if (needs === 1) return 'One request needs you today. Everything else can wait.';
  return `${needs} requests need you today. Start at the top.`;
}

/** A safe external link for a portal URL: http(s) only; a bare domain gets https://. */
export function portalHref(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ''; // another scheme (javascript:, mailto: …): don't link
  return `https://${u}`;
}

/** The main button for one request. Labels say what happens next.
 *  opts.onDetail: true when shown on the request's own page, so it never links to itself. */
export function actionLink(item, cls = 'btn btn-primary', opts = {}) {
  const id = item.req.id;
  const t = item.action.type;
  const kind = item.action.kind;
  const newReq = `#/letter/new?app=${encodeURIComponent(item.req.applicationId)}`;
  let label = '';
  if (t === 'ask' && item.action.due) label = 'Write the request email';
  else if (t === 'follow_up') label = 'Write a follow-up';
  else if (t === 'remind_materials') label = kind === 'late' ? 'Write a follow-up' : 'Write a reminder';
  if (label) return `<a class="${cls}" href="#/letter/${id}/draft">${icon('mail')}${label}</a>`;
  if (t === 'replace' || t === 'backup') return `<a class="${cls}" href="${newReq}">${icon('plus')}Ask someone else</a>`;
  if (t === 'contact_program') {
    const href = portalHref(item.app?.portalUrl);
    if (href) return `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">Open the application portal<span class="sr-only"> (opens in a new tab)</span></a>`;
    if (item.app?.id) return `<a class="${cls}" href="#/programs/${item.app.id}/edit">Add the program’s portal link</a>`;
  }
  if (opts.onDetail) return `<a class="${cls}" href="#/letter/${id}/draft">${icon('mail')}Write an email</a>`;
  return `<a class="${cls}" href="#/letter/${id}">Open request</a>`;
}

/** Secondary way forward next to the main button: one more nudge when the advice is a backup,
 *  or a thank-you when they can't write it. */
export function backupLink(item, cls = 'btn btn-secondary') {
  if (item.action.type === 'backup') return `<a class="${cls}" href="#/letter/${item.req.id}/draft?kind=second">${icon('mail')}Write one more follow-up</a>`;
  if (item.action.type === 'replace') return `<a class="${cls}" href="#/letter/${item.req.id}/draft?kind=thanks">${icon('mail')}Write a thank-you</a>`;
  return '';
}

function lastFollowUp(req) {
  const f = (req.followUps || []).filter((x) => x && isValidDate(x.on));
  return f.length ? f[f.length - 1].on : '';
}

/** A date written in an action label, e.g. "Wait until Sat 28 Nov" → "Sat 28 Nov". */
const labelDate = (label) => (/(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} [A-Z][a-z]{2}/.exec(label || '') || [''])[0];

