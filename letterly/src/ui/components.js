// Small building blocks: icons, chips, form fields, error summary, toasts, dialogs, the "submitted" stamp.
import { esc } from '../lib/util.js';
import { STATUS } from '../lib/engine.js';

/* ---------- Icons (inline SVG, decorative: the words next to them carry the meaning) ---------- */
const P = {
  not_asked: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/>',
  asked: '<rect x="3.5" y="6" width="17" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2"/>',
  reminded: '<path d="M12 4a8 8 0 1 1-7.4 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 4v5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 8v4l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  agreed: '<path d="M4 20l4-1 11-11-3-3L5 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 7l3 3" stroke="currentColor" stroke-width="2"/>',
  submitted: '<circle cx="12" cy="12" r="9" fill="currentColor"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="var(--on-solid)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  declined: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6.5 17.5l11-11" stroke="currentColor" stroke-width="2"/>',
  urgent: '<path d="M12 3l10 18H2z" fill="currentColor"/><path d="M12 9v5" stroke="var(--on-solid)" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.3" fill="var(--on-solid)"/>',
  high: '<path d="M12 3l9 9-9 9-9-9z" fill="currentColor"/>',
  medium: '<path d="M12 4l8 8-8 8-8-8z" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  low: '<circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  done: '<circle cx="12" cy="12" r="9" fill="currentColor"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="var(--on-solid)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  mail: '<rect x="3.5" y="6" width="17" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2"/>',
  today: '<rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h16M9 3v4M15 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  people: '<circle cx="9" cy="9" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 5.5a3.3 3.3 0 0 1 0 6.5M18 14.8c2 .7 3 2.4 3 5.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  school: '<path d="M2 9l10-5 10 5-10 5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" fill="none" stroke="currentColor" stroke-width="2"/>',
  me: '<circle cx="12" cy="8.5" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 20.5c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" fill="none" stroke="currentColor" stroke-width="2"/>',
  google: '<path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.9 1.5l2.8-2.8A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z"/>',
  offline: '<path d="M3 3l18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M14.5 10.4A10 10 0 0 1 19 13M2 9.5a15 15 0 0 1 4.3-2.8M11 5.1A15 15 0 0 1 22 9.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="19.5" r="1.3" fill="currentColor"/>',
};
export const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`;

/* Visible labels from the UX spec (6.3). Keyed by engine key, so they stay right whatever the engine calls them. */
const STATUS_LABELS = {
  not_asked: 'Not asked yet', asked: 'Asked, waiting', reminded: 'Followed up, waiting',
  agreed: 'Said yes', submitted: 'Submitted', declined: 'Can’t write',
};
const RISK_LABELS = { urgent: 'Urgent', high: 'High risk', medium: 'Medium risk', low: 'Low risk', done: 'Done' };

export const statusLabel = (status) => STATUS_LABELS[status] || STATUS[status]?.label || '';
export const riskLabel = (level) => RISK_LABELS[level?.key] || level?.label || '';

/* Text first, symbol second (rule 21). */
export const statusChip = (status) =>
  `<span class="chip st-${status}"><span class="sr-only">Status: </span>${esc(statusLabel(status))}${icon(status)}</span>`;

export const riskChip = (level) =>
  `<span class="chip rk-${level.key}"><span class="sr-only">Risk: </span>${esc(riskLabel(level))}${icon(level.key)}</span>`;

/* ---------- Form fields: label above, hint, error slot ---------- */
export function field(o) {
  const hintId = o.hint ? `${o.id}-hint` : '';
  const desc = hintId ? ` aria-describedby="${hintId}"` : '';
  const req = o.required ? ' aria-required="true"' : '';
  const control = o.multiline
    ? `<textarea id="${o.id}" name="${o.id}" rows="${o.rows || 3}"${desc}>${esc(o.value || '')}</textarea>`
    : `<input id="${o.id}" name="${o.id}" type="${o.type || 'text'}" value="${esc(o.value ?? '')}"${req}${desc}` +
      `${o.inputmode ? ` inputmode="${o.inputmode}"` : ''}${o.placeholder ? ` placeholder="${esc(o.placeholder)}"` : ''}` +
      ` autocomplete="${o.autocomplete || 'off'}"${o.autofocus ? ' autofocus' : ''}${o.spellcheck === false ? ' spellcheck="false"' : ''}>`;
  return `<div class="field">
    <label for="${o.id}">${esc(o.label)}${o.optional ? ' <span class="opt">optional</span>' : ''}</label>
    ${o.hint ? `<p class="hint" id="${hintId}">${esc(o.hint)}</p>` : ''}
    ${o.trailing ? `<div class="with-trailing">${control}${o.trailing}</div>` : control}
    <p class="err" id="${o.id}-error" hidden></p>
  </div>`;
}

export function select(o) {
  const hintId = o.hint ? `${o.id}-hint` : '';
  return `<div class="field">
    <label for="${o.id}">${esc(o.label)}</label>
    ${o.hint ? `<p class="hint" id="${hintId}">${esc(o.hint)}</p>` : ''}
    <div class="select-wrap"><select id="${o.id}" name="${o.id}"${hintId ? ` aria-describedby="${hintId}"` : ''}>
      ${o.options.map((op) => `<option value="${esc(op.value)}"${String(op.value) === String(o.value) ? ' selected' : ''}>${esc(op.label)}</option>`).join('')}
    </select></div>
    <p class="err" id="${o.id}-error" hidden></p>
  </div>`;
}

/** Summary at the top (focused, announced) plus a message under each field. */
export function showErrors(form, errors) {
  clearErrors(form);
  const keys = Object.keys(errors);
