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
      lines.push(warm
        ? 'If it would help, I am happy to resend my CV, statement draft or any details about the program.'
        : 'I would be glad to resend my CV, statement of purpose, or any other supporting material.');
      lines.push('');
    }

    switch (opts.kind) {
      case 'ask':
        subject = 'Request for a recommendation letter: ' + (app ? app.program + ', ' + app.university : 'graduate application');
        lines.push(warm ? 'I hope you are well.' : 'I hope this message finds you well.');
        lines.push('');
        lines.push('I am applying to ' + prog + ' and would be honored if you would consider writing a letter of recommendation for me.' +
          (course ? ' I learned a great deal in ' + course + ' and your teaching shaped my interest in this field.' : ''));
        lines.push('');
        if (opts.mentionDeadline && dl) { lines.push('The deadline is ' + dl + ', and I will send everything you need well before then, including my CV, a draft of my statement and the submission steps.'); lines.push(''); }
        easyOut(warm
          ? 'I know how busy this time of year is, so please feel free to tell me if you are not able to take this on.'
          : 'I understand that you receive many requests, and I would respect your decision if you are unable to write one.');
        break;

      case 'check_in':
        subject = 'Following up: recommendation letter for ' + (app ? app.program : 'my application');
        lines.push(warm ? 'I hope your week is going well.' : 'I hope you are well.');
        lines.push('');
        lines.push('I am writing to gently follow up on my request' + (askedOn ? ' from ' + askedOn : '') + ' for a letter of recommendation for ' + prog + '.' +
          (opts.mentionDeadline && dl ? ' The deadline is ' + dl + '.' : ''));
        lines.push('');
        offer();
        easyOut();
        lines.push('Thank you for considering it.');
        lines.push('');
        break;

      case 'second':
        subject = 'Gentle reminder: recommendation letter for ' + (app ? app.program : 'my application') + (dlShort && opts.mentionDeadline ? ' (due ' + dlShort + ')' : '');
        lines.push('I know how many requests you may be handling, so this is just a short second note about my request for a recommendation letter for ' + prog + '.' +
          (opts.mentionDeadline && dl ? ' The deadline is ' + dl + '.' : ''));
        lines.push('');
        lines.push(warm
          ? 'A quick "yes" or "not this time" is all I need, and I am glad to answer any questions.'
          : 'A brief reply confirming whether you are able to write the letter would be very helpful.');
        lines.push('');
        offer();
        break;

      case 'materials':
        subject = 'Reminder: recommendation letter' + (dlShort ? ' due ' + dlShort : '') + ' for ' + (app ? app.program : 'my application');
        lines.push('Thank you again for agreeing to write a letter of recommendation for ' + prog + '. This is only a friendly reminder' +
          (dl ? ' that the deadline is ' + dl : '') + '.');
        lines.push('');
        if (app && app.portalUrl) { lines.push('You can upload the letter here: ' + app.portalUrl); lines.push(''); }
        else lines.push('The program will email you a link to upload the letter; please tell me if you have not received it.'), lines.push('');
        offer();
        break;

      case 'thanks':
        subject = 'Thank you for your recommendation letter';
        lines.push('Thank you for submitting your letter of recommendation for ' + prog + '. I truly appreciate the time and care it took, especially at a busy time of year.');
        lines.push('');
        lines.push('I will let you know how the applications turn out.');
        lines.push('');
        break;

      default:
        subject = 'Recommendation letter';
        lines.push('[Write your message here]');
        lines.push('');
    }

    lines.push(warm ? 'With many thanks,' : 'Kind regards,');
    lines.push(me);
    return { subject: subject, body: lines.join('\n') };
  };

  /** mailto: link for "Open in my email app". */
  M.mailto = function (to, subject, body) {
    return 'mailto:' + encodeURIComponent(to || '') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
