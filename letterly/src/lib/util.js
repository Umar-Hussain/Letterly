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
