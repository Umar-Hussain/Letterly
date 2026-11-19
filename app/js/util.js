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
