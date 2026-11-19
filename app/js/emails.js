/* Letterly - polite email draft generator.
   Plain templates with options. Nothing is sent: the student edits, copies and sends from their own email. */
(function (g) {
  const LL = (g.LL = g.LL || {});
  const U = LL.util;
  const M = (LL.emails = {});

  M.KINDS = {
    ask: 'Ask for a letter',
    check_in: 'Gentle follow-up',
    second: 'Second, shorter reminder',
    materials: 'Reminder about deadline and materials',
    thanks: 'Thank-you note'
  };
  M.TONES = { warm: 'Warm', formal: 'Formal' };

  /** Pick the draft type that matches the request's current situation. */
  M.defaultKind = function (item) {
    const st = item.status;
    if (st === 'not_asked') return 'ask';
    if (st === 'asked') return 'check_in';
    if (st === 'reminded') return 'second';
    if (st === 'agreed') return 'materials';
    if (st === 'submitted') return 'thanks';
    return 'check_in';
  };

  function firstCourse(rec) {
    const c = String((rec && rec.courses) || '').split(/[;,]/)[0].trim();
    return c;
  }

  /**
   * opts: { kind, tone, student, rec, app, req, mentionDeadline, offerMaterials, easyOut }
   * Returns { subject, body }.
   */
  M.build = function (opts) {
    const warm = opts.tone !== 'formal';
    const rec = opts.rec, app = opts.app, req = opts.req;
    const me = (opts.student && opts.student.name && opts.student.name.trim()) || '[Your name]';
    const prog = app ? app.program + ' at ' + app.university : 'the program';
    const dl = app && U.isValidDate(app.deadline) ? U.formatDate(app.deadline) : '';
    const dlShort = app && U.isValidDate(app.deadline) ? U.formatShort(app.deadline) : '';
    const askedOn = req && req.askedOn && U.isValidDate(req.askedOn) ? U.formatDate(req.askedOn) : '';
    const course = firstCourse(rec);
    const lines = [];
    let subject = '';

    lines.push('Dear ' + U.salutation(rec) + ',');
    lines.push('');

    function easyOut(extra) {
      if (!opts.easyOut) return;
      lines.push(extra || (warm
        ? 'If your schedule makes this difficult, please just tell me. I will completely understand and make other plans.'
        : 'If you are unable to write the letter, please let me know and I will make other arrangements.'));
      lines.push('');
    }
    function offer() {
      if (!opts.offerMaterials) return;
