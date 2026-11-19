/* Letterly - small helpers: date maths, escaping, ids.
   Dates are plain "YYYY-MM-DD" strings so there are no time-zone surprises. */
(function (g) {
  const LL = (g.LL = g.LL || {});
  const U = (LL.util = {});

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /** Escape text before putting it into an HTML string. */
  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  U.uid = function (prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  };

  U.pad = function (n) { return String(n).padStart(2, '0'); };

  /** Local date of a JS Date as YYYY-MM-DD. */
  U.toISO = function (d) {
    return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate());
  };

  /** Returns a UTC Date for a valid YYYY-MM-DD string, otherwise null. */
  U.parseISO = function (s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? '' : s).trim());
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  };

  U.isValidDate = function (s) { return U.parseISO(s) !== null; };

  U.dayNum = function (s) {
    const d = U.parseISO(s);
    return d ? Math.round(d.getTime() / 86400000) : null;
  };

  /** a - b in whole days. */
  U.diffDays = function (a, b) { return U.dayNum(a) - U.dayNum(b); };

  U.addDays = function (iso, n) {
    const d = U.parseISO(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return d.getUTCFullYear() + '-' + U.pad(d.getUTCMonth() + 1) + '-' + U.pad(d.getUTCDate());
  };

  /** "12 Mar 2026" */
  U.formatDate = function (iso) {
    const d = U.parseISO(iso);
    if (!d) return '';
    return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  };

  /** "12 Mar" */
  U.formatShort = function (iso) {
    const d = U.parseISO(iso);
    if (!d) return '';
    return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()];
  };

  U.plural = function (n, one, many) {
    return n + ' ' + (Math.abs(n) === 1 ? one : (many || one + 's'));
  };

  /** "in 12 days", "tomorrow", "today", "3 days ago" */
  U.relDays = function (n) {
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return 'yesterday';
    if (n > 1) return 'in ' + n + ' days';
    return Math.abs(n) + ' days ago';
  };

  U.isEmail = function (s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim()); };

  U.clamp = function (n, lo, hi) { return Math.max(lo, Math.min(hi, n)); };

  /** Display name used in sentences, e.g. "Dr. Maya Hassan". */
  U.recName = function (rec) {
    if (!rec) return 'Your recommender';
    const t = (rec.title || '').trim();
    return (t ? t + ' ' : '') + rec.name;
  };

  /** Greeting name for emails, e.g. "Dr. Hassan". */
  U.salutation = function (rec) {
    if (!rec) return '';
    if (rec.salutation && rec.salutation.trim()) return rec.salutation.trim();
    const parts = String(rec.name || '').trim().split(/\s+/);
    const last = parts[parts.length - 1] || '';
    const t = (rec.title || '').trim();
    return t ? t + ' ' + last : rec.name;
  };

  U.deepCopy = function (o) { return JSON.parse(JSON.stringify(o)); };
})(typeof globalThis !== 'undefined' ? globalThis : window);
