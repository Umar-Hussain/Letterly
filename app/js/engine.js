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
