/* Letterly - priority and follow-up engine.
   Rule-based and fully explainable: every point in the score has a label and a reason.
   Pure functions only (no DOM, no storage) so it can be tested in Node. */
(function (g) {
  const LL = (g.LL = g.LL || {});
  const U = LL.util;
  const E = (LL.engine = {});

  /* ---- Constants (shown to the user on the "How priority works" page) ---- */
  E.STATUS = {
    not_asked: { label: 'Not asked yet', symbol: '○' },
    asked: { label: 'Asked, no reply', symbol: '◔' },
    reminded: { label: 'Reminded', symbol: '◑' },
    agreed: { label: 'Agreed to write', symbol: '●' },
    submitted: { label: 'Submitted', symbol: '✓' },
    declined: { label: 'Declined', symbol: '✕' }
  };
  E.STATUS_ORDER = ['not_asked', 'asked', 'reminded', 'agreed', 'submitted', 'declined'];

  /* Assumption (outside course material): days a recommender usually still needs. */
  E.NEED = { not_asked: 14, asked: 7, reminded: 7, agreed: 4 };
  E.COOLDOWN = 3;                                   // never nudge sooner than this after a message
  E.SILENCE = { fast: 4, average: 6, slow: 5, unknown: 6 }; // days of silence before a nudge
  E.MAX_FOLLOWUPS = 3;

  E.LEVELS = [
    { min: 70, key: 'urgent', label: 'Urgent', symbol: '⚠' },
    { min: 50, key: 'high', label: 'High', symbol: '▲' },
    { min: 30, key: 'medium', label: 'Medium', symbol: '◆' },
    { min: 0, key: 'low', label: 'Low', symbol: '▼' }
  ];
  E.DONE_LEVEL = { key: 'done', label: 'Done', symbol: '✓' };

  function levelFor(score) {
    for (let i = 0; i < E.LEVELS.length; i++) if (score >= E.LEVELS[i].min) return E.LEVELS[i];
    return E.LEVELS[E.LEVELS.length - 1];
  }

  /* ---- Helpers ---- */
  function lastContact(req) {
    let d = req.askedOn || null;
    (req.followUps || []).forEach(function (f) {
      if (f.on && U.isValidDate(f.on) && (!d || U.dayNum(f.on) > U.dayNum(d))) d = f.on;
    });
    return d;
  }
  E.lastContact = lastContact;

  function deadlineIs(daysLeft) {
    if (daysLeft < 0) return 'passed ' + U.plural(-daysLeft, 'day') + ' ago';
    if (daysLeft === 0) return 'is today';
    if (daysLeft === 1) return 'is tomorrow';
    return 'is in ' + daysLeft + ' days';
  }

  function pressure(daysLeft, need) {
    if (daysLeft < 0) return { pts: 50, slack: daysLeft - need, detail: 'The deadline has passed.' };
    const slack = daysLeft - need;
    const pts = slack <= 0 ? 50 : slack <= 3 ? 38 : slack <= 7 ? 26 : slack <= 14 ? 15 : slack <= 30 ? 6 : 1;
    const spare = slack <= 0 ? 'no spare time' : U.plural(slack, 'spare day');
    return {
      pts: pts, slack: slack,
      detail: 'The deadline ' + deadlineIs(daysLeft) + ' and this letter usually needs about ' + need + ' days, leaving ' + spare + '.'
    };
  }

  /** How quickly a recommender usually answers, worked out from past requests. */
  E.responsiveness = function (state, recId, today) {
    const samples = [];
    state.requests.forEach(function (r) {
      if (r.recommenderId !== recId || !r.askedOn) return;
      if (r.repliedOn) {
        const d = U.diffDays(r.repliedOn, r.askedOn);
        if (d >= 0) samples.push(d);
      } else if (r.status === 'asked' || r.status === 'reminded') {
        const w = U.diffDays(today, r.askedOn);
        if (w >= 7) samples.push(w); // a long silence counts as a slow sample
      }
    });
    if (!samples.length) return { level: 'unknown', avg: null, n: 0, label: 'No reply history yet' };
    const avg = samples.reduce(function (a, b) { return a + b; }, 0) / samples.length;
    const level = avg <= 3 ? 'fast' : avg <= 7 ? 'average' : 'slow';
    const rounded = Math.round(avg);
    const words = { fast: 'Usually replies quickly', average: 'Usually replies in about a week', slow: 'Often slow to reply' };
    return { level: level, avg: avg, n: samples.length, label: words[level] + ' (about ' + U.plural(rounded, 'day') + ', from ' + U.plural(samples.length, 'request') + ')' };
  };

  /** Work out the score, risk level, suggested action and reason for one request. */
  E.evaluate = function (req, ctx) {
    const today = ctx.today, rec = ctx.rec, app = ctx.app;
    const resp = ctx.resp || { level: 'unknown', avg: null, n: 0 };
    const n = U.recName(rec);
    const prog = app ? app.program + ' at ' + app.university : 'this program';
    const daysLeft = app && U.isValidDate(app.deadline) ? U.diffDays(app.deadline, today) : 999;
    const lc = lastContact(req);
    const since = lc ? Math.max(0, U.diffDays(today, lc)) : 0;
    const status = req.status;
    const followCount = (req.followUps || []).length;

    const out = {
      req: req, rec: rec, app: app, status: status, daysLeft: daysLeft, since: since,
      lastContact: lc, resp: resp, factors: [], nextCheck: null, followCount: followCount,
      action: { type: 'none', label: '', due: false }, reason: '', score: 0
    };
    let score = 0;
    function add(label, pts, detail) { out.factors.push({ label: label, pts: pts, detail: detail }); score += pts; }

    if (status === 'submitted') {
      out.level = E.DONE_LEVEL;
      out.score = 0;
      out.action = { type: 'done', label: 'Nothing to do', due: false };
      out.reason = n + ' submitted this letter' + (req.submittedOn ? ' on ' + U.formatDate(req.submittedOn) : '') + '. A short thank-you note is a kind finish.';
      return finish(out, req, today);
    }

    if (status === 'declined') {
      const p = pressure(daysLeft, E.NEED.not_asked);
      add('Recommender declined', 30,n + ' said no, so you need another recommender.');
      add('Deadline pressure', p.pts, p.detail);
      out.action = { type: 'replace', label: 'Ask someone else', due: true };
      out.reason = n + ' declined and the deadline for ' + prog + ' ' + deadlineIs(daysLeft) + '. Choose another recommender soon so they have time to write.';
      return finish(out, req, today, score);
    }

    if (daysLeft < 0) {
      add('Deadline passed', 50, 'The deadline was ' + U.plural(-daysLeft, 'day') + ' ago.');
      add('Letter not marked submitted', 45, 'This letter is not marked as submitted.');
      out.action = { type: 'contact_program', label: 'Contact the program', due: true };
      out.reason = 'The deadline for ' + prog + ' passed ' + U.plural(-daysLeft, 'day') + ' ago and this letter is not marked submitted. Check the portal, then ask the program if a late letter is accepted.';
      return finish(out, req, today, score);
    }

    const need = E.NEED[status] || 7;
    const p = pressure(daysLeft, need);
    add('Deadline pressure', p.pts, p.detail);

    if (status === 'not_asked') {
      add('Not asked yet', 20, 'You have not sent the request email yet.');
      const askBy = U.addDays(app.deadline, -E.NEED.not_asked);
      out.nextCheck = askBy;
      if (daysLeft <= 21) {
        const tight = p.slack <= 0;
        out.action = { type: 'ask', label: tight ? 'Ask today' : 'Ask by ' + U.formatShort(askBy), due: true };
        out.reason = tight
          ? 'You have not asked ' + n + ' yet and the deadline ' + deadlineIs(daysLeft) + '. Most recommenders like about 2 weeks: ask today and say the timing is short.'
          : 'You have not asked ' + n + ' yet and the deadline ' + deadlineIs(daysLeft) + '. Ask by ' + U.formatDate(askBy) + ' to give about 2 weeks.';
      } else {
        out.action = { type: 'ask', label: 'Ask by ' + U.formatShort(askBy), due: false };
        out.reason = 'No rush yet: the deadline ' + deadlineIs(daysLeft) + '. Plan to ask ' + n + ' by ' + U.formatDate(askBy) + '.';
      }
      return finish(out, req, today, score);
    }

    if (status === 'asked' || status === 'reminded') {
      let threshold = E.SILENCE[resp.level] || 6;
      let cooldown = E.COOLDOWN;
      if (p.slack <= 7) threshold = Math.min(threshold, 4);
      if (daysLeft <= 2) { threshold = 1; cooldown = 1; }
      const silencePts = since >= 14 ? 30 : since >= 10 ? 24 : since >= 7 ? 18 : since >= 4 ? 10 : since >= 2 ? 4 : 0;
      add('Silence since your last message', silencePts, 'Your last message was ' + (since === 0 ? 'today' : U.plural(since, 'day') + ' ago') + ' and there is no reply yet.');
      const rp = { slow: 10, unknown: 4, average: 2, fast: 0 }[resp.level] || 0;
      add('Recommender replies', rp, resp.label || 'No reply history yet');
      const due = since >= threshold && since >= cooldown;
      const next = U.addDays(lc, Math.max(threshold, cooldown));
      out.nextCheck = U.diffDays(next, today) > 0 ? next : today;
      if (due) {
        const backup = followCount >= E.MAX_FOLLOWUPS;
        out.action = { type: backup ? 'backup' : 'follow_up', label: backup ? 'Follow up and line up a backup' : 'Follow up today', due: true };
        out.reason = n + ' has not replied in ' + U.plural(since, 'day') + ' and the deadline ' + deadlineIs(daysLeft) + ': follow up today.' +
          (resp.level === 'slow' ? ' They are often slow to reply, so a short note is not pushy.' : '') +
          (backup ? ' You have already followed up ' + followCount + ' times; consider asking a backup recommender too.' : '');
      } else if (since < cooldown) {
        out.action = { type: 'wait', label: 'Wait a little', due: false };
        out.reason = 'You wrote ' + (since === 0 ? 'today' : U.plural(since, 'day') + ' ago') + '. Another message this soon can feel pushy. Next check-in: ' + U.formatDate(out.nextCheck) + '. The deadline ' + deadlineIs(daysLeft) + '.';
      } else {
        out.action = { type: 'wait', label: 'Wait until ' + U.formatShort(out.nextCheck), due: false };
        out.reason = n + ' has had ' + U.plural(since, 'day') + ' to reply, which is still reasonable. The deadline ' + deadlineIs(daysLeft) + '. Check again on ' + U.formatDate(out.nextCheck) + '.';
      }
      return finish(out, req, today, score);
    }

    /* status === 'agreed' */
    const quiet = since >= 10 ? 12 : since >= 5 ? 6 : 0;
    add('No news since they agreed', quiet, 'Last contact was ' + (since === 0 ? 'today' : U.plural(since, 'day') + ' ago') + '.');
    const rpa = { slow: 10, unknown: 4, average: 2, fast: 0 }[resp.level] || 0;
    add('Recommender replies', rpa, resp.label || 'No reply history yet');
    const remindOn = U.addDays(app.deadline, -(need + 7));
    if (daysLeft <= need + 7 && since >= E.COOLDOWN) {
      out.action = { type: 'remind_materials', label: 'Send a gentle reminder', due: true };
      out.reason = n + ' agreed to write, and the deadline ' + deadlineIs(daysLeft) + '. A short reminder with the deadline and the upload link is helpful now.';
      out.nextCheck = today;
    } else {
      out.nextCheck = U.diffDays(remindOn, today) > 0 ? remindOn : U.addDays(today, E.COOLDOWN);
      out.action = { type: 'wait', label: 'No action needed', due: false };
      out.reason = n + ' agreed to write. The deadline ' + deadlineIs(daysLeft) + '; one friendly reminder about ' + (need + 7) + ' days before it is enough' + (U.diffDays(remindOn, today) > 0 ? ' (around ' + U.formatDate(remindOn) + ').' : '.');
    }
    return finish(out, req, today, score);
  };

  function finish(out, req, today, score) {
    if (score !== undefined) {
      out.score = U.clamp(Math.round(score), 0, 100);
      out.level = levelFor(out.score);
    }
    out.snoozed = !!(req.snoozedUntil && U.isValidDate(req.snoozedUntil) && U.diffDays(req.snoozedUntil, today) > 0);
    out.dismissed = !!(req.dismissedStatus && req.dismissedStatus === req.status && out.level.key !== 'done');
    out.quiet = out.snoozed || out.dismissed;
    out.top = out.factors.slice().sort(function (a, b) { return b.pts - a.pts; })[0] || null;
    return out;
  }

  /** Evaluate every request and sort: active first (highest score), then snoozed/dismissed, then done. */
  E.rankAll = function (state, today) {
    const recs = {}, apps = {}, resps = {};
    state.recommenders.forEach(function (r) { recs[r.id] = r; });
    state.applications.forEach(function (a) { apps[a.id] = a; });
    const items = state.requests.map(function (req) {
      if (!resps[req.recommenderId]) resps[req.recommenderId] = E.responsiveness(state, req.recommenderId, today);
      return E.evaluate(req, { today: today, rec: recs[req.recommenderId], app: apps[req.applicationId], resp: resps[req.recommenderId] });
    });
    function group(i) { return i.level.key === 'done' ? 2 : i.quiet ? 1 : 0; }
    items.sort(function (a, b) {
      return group(a) - group(b) || b.score - a.score || a.daysLeft - b.daysLeft;
    });
    return items;
  };

  /** Items that need a follow-up action today and have not been snoozed or dismissed. */
  E.nudges = function (ranked) {
    return ranked.filter(function (i) { return i.action.due && !i.quiet && i.level.key !== 'done'; });
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
