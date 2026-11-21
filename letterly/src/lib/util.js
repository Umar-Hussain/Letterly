// Small helpers: dates as "YYYY-MM-DD" strings (no time-zone surprises), escaping, names.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Escape text before it goes into an HTML string. */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const pad = (n) => String(n).padStart(2, '0');

/** Local calendar date of a JS Date. */
export function toISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO() {
  return toISO(new Date());
}

/** UTC Date for a valid YYYY-MM-DD string, otherwise null. Rejects 2026-02-31. */
export function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

export const isValidDate = (s) => parseISO(s) !== null;

export function dayNum(s) {
  const d = parseISO(s);
  return d ? Math.round(d.getTime() / 86400000) : null;
}

/** a − b in whole days. */
export const diffDays = (a, b) => dayNum(a) - dayNum(b);

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** "Thu 27 Nov" */
export function fmtDay(iso) {
  const d = parseISO(iso);
  return d ? `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : '';
}

/** "27 Nov 2026" */
export function fmtDate(iso) {
  const d = parseISO(iso);
  return d ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : '';
}

export function monthShort(iso) {
  const d = parseISO(iso);
  return d ? MONTHS[d.getUTCMonth()] : '';
}

export function dayOfMonth(iso) {
  const d = parseISO(iso);
  return d ? d.getUTCDate() : '';
}

export const plural = (n, one, many) => `${n} ${Math.abs(n) === 1 ? one : many || one + 's'}`;

/** "today", "tomorrow", "in 5 days", "3 days ago" */
export function relDays(n) {
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 1 ? `in ${n} days` : `${-n} days ago`;
}

export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || '').trim());

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/** "Dr. Sana Khan" */
export function recName(rec) {
  if (!rec) return 'Your recommender';
  const t = (rec.title || '').trim();
  return (t ? t + ' ' : '') + (rec.name || '').trim();
}

/** "Dr. Khan" – used in short sentences and email greetings. */
export function shortName(rec) {
  if (!rec) return 'your recommender';
  if (rec.salutation && rec.salutation.trim()) return rec.salutation.trim();
  const parts = String(rec.name || '').trim().split(/\s+/);
  const last = parts[parts.length - 1] || '';
  const t = (rec.title || '').trim();
  return t ? `${t} ${last}` : rec.name;
}

export function firstName(full) {
  return String(full || '').trim().split(/\s+/)[0] || '';
}

export const deepCopy = (o) => JSON.parse(JSON.stringify(o));
