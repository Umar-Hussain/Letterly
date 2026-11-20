/* Letterly - screens. Each view returns { title, html }. All user text goes through esc(). */
(function (g) {
  const LL = (g.LL = g.LL || {});
  const U = LL.util, E = LL.engine, S = LL.store, UI = LL.ui, M = LL.emails;
  const esc = U.esc;
  const V = (LL.views = {});

  /* ---------- Shared pieces ---------- */
  function banners() {
    const st = S.get();
    let h = '';
    if (!S.persistent) h += '<div class="banner banner-warn" role="note"><strong>Your browser is blocking saving.</strong> You can still use Letterly now, but nothing will be kept when you close this tab. Use Export in Settings to keep a copy.</div>';
    if (st.settings.testDate && U.isValidDate(st.settings.testDate)) h += '<div class="banner banner-info" role="note">Pretending today is <strong>' + esc(U.formatDate(st.settings.testDate)) + '</strong> (for demos and testing). <a href="#/settings">Change in Settings</a></div>';
    return h;
  }

  function actionButton(item, small) {
    const cls = 'btn ' + (small ? 'btn-small ' : '');
    const id = item.req.id;
    const t = item.action.type;
    if (!item.action.due) return '<a class="' + cls + 'btn-secondary" href="#/request/' + id + '">Open details</a>';
    if (t === 'ask') return '<a class="' + cls + 'btn-primary" href="#/request/' + id + '/draft">Write request email</a>';
    if (t === 'follow_up' || t === 'backup') return '<a class="' + cls + 'btn-primary" href="#/request/' + id + '/draft">Write follow-up email</a>';
    if (t === 'remind_materials') return '<a class="' + cls + 'btn-primary" href="#/request/' + id + '/draft">Write reminder email</a>';
    if (t === 'replace') return '<a class="' + cls + 'btn-primary" href="#/request/new?app=' + encodeURIComponent(item.req.applicationId) + '">Add another recommender</a>';
    return '<a class="' + cls + 'btn-primary" href="#/request/' + id + '">Open details</a>';
  }

  function metaLine(item) {
    const parts = [];
    if (item.app) parts.push('Deadline ' + esc(U.formatShort(item.app.deadline)) + ' (' + esc(U.relDays(item.daysLeft)) + ')');
    if (item.req.askedOn) parts.push('Asked ' + esc(U.relDays(-U.diffDays(LL.store.today(), item.req.askedOn))));
    const fu = item.req.followUps || [];
    if (fu.length) {
      const last = fu[fu.length - 1].on;
      parts.push('Follow-up sent ' + esc(U.formatShort(last)) + (fu.length > 1 ? ' (' + fu.length + ' so far)' : ''));
    }
    return parts.join(' &middot; ');
  }

  function letterCard(item, opts) {
    opts = opts || {};
    const r = item.req;
    const quietChip = item.snoozed ? '<span class="chip chip-quiet">Snoozed until ' + esc(U.formatShort(r.snoozedUntil)) + '</span>' : item.dismissed ? '<span class="chip chip-quiet">Suggestion dismissed</span>' : '';
    const forText = item.app ? esc(item.app.program) + ', ' + esc(item.app.university) : 'Program removed';
    return '<li class="card letter level-' + item.level.key + (opts.big ? ' letter-big' : '') + '">' +
      '<div class="card-head"><' + (opts.big ? 'h3' : 'h3') + ' class="letter-title"><a href="#/request/' + r.id + '">' + esc(U.recName(item.rec)) + '</a><span class="for"> for ' + forText + '</span></' + (opts.big ? 'h3' : 'h3') + '>' +
      '<div class="chips">' + UI.statusChip(item.status) + UI.riskChip(item.level) + quietChip + '</div></div>' +
      '<p class="meta">' + metaLine(item) + '</p>' +
      '<p class="suggest"><strong>' + esc(item.action.label) + '.</strong> ' + esc(item.reason) + '</p>' +
      '<div class="btn-row">' + actionButton(item, !opts.big) +
      (item.action.due && !item.quiet && item.level.key !== 'done' ? '<button type="button" class="btn btn-small btn-secondary" data-action="snooze" data-id="' + r.id + '" data-days="3">Snooze 3 days</button>' : '') +
      '</div></li>';
  }
  V.letterCard = letterCard;

  /* ---------- Dashboard (the hub) ---------- */
  V.filter = 'all';

  V.dashboard = function () {
    const st = S.get();
    const today = S.today();
    const ranked = E.rankAll(st, today);
    const nudges = E.nudges(ranked);
    const done = ranked.filter(function (i) { return i.level.key === 'done'; });
    const active = ranked.length - done.length;

    let h = banners();
    h += '<h1 id="page-title" tabindex="-1">My letters</h1>';

    if (st.meta.sample) {
      h += '<div class="banner banner-info" role="note"><span><strong>This is sample data</strong> so you can try Letterly. Dates are set relative to today.</span> <button type="button" class="btn btn-small btn-secondary" data-action="clear-all">Clear sample data and start fresh</button></div>';
    }

    if (!ranked.length) {
      h += '<section class="empty" aria-labelledby="empty-h"><h2 id="empty-h">No letters yet</h2>' +
        '<p>A letter request is one recommender writing one letter for one program. Add the first one, and Letterly will tell you when to follow up and why.</p>' +
        '<div class="btn-row"><a class="btn btn-primary" href="#/request/new">Add your first letter</a>' +
        '<button type="button" class="btn btn-secondary" data-action="load-sample">Try it with sample data</button></div></section>';
      return { title: 'My letters', html: h };
    }

    const summary = nudges.length
      ? '<strong>' + U.plural(nudges.length, 'letter') + (nudges.length === 1 ? ' needs' : ' need') + ' action today.</strong>'
      : '<strong>Nothing needs action today.</strong>';
    h += '<p class="summary" role="status">' + summary + ' ' + U.plural(active, 'active letter') + ', ' + done.length + ' submitted.</p>';

    const top = ranked.find(function (i) { return !i.quiet && i.level.key !== 'done'; });
    if (top) {
      h += '<section aria-labelledby="top-h" class="top"><h2 id="top-h">Most at risk</h2><ul class="cards">' + letterCard(top, { big: true }) + '</ul>' +
        '<p class="how-link"><a href="#/request/' + top.req.id + '#how">How was this worked out?</a></p></section>';
    }

    const counts = {
      all: ranked.length,
      action: nudges.length,
      waiting: ranked.filter(function (i) { return i.level.key !== 'done' && !(i.action.due && !i.quiet); }).length,
      done: done.length
    };
    const labels = { all: 'All', action: 'Needs action', waiting: 'Waiting', done: 'Submitted' };
    h += '<section aria-labelledby="all-h"><h2 id="all-h">All letters, most urgent first</h2>' +
      '<div class="filters" role="group" aria-label="Filter letters">' +
      ['all', 'action', 'waiting', 'done'].map(function (k) {
        return '<button type="button" class="filter" data-action="filter" data-filter="' + k + '" aria-pressed="' + (V.filter === k) + '">' + labels[k] + ' (' + counts[k] + ')</button>';
      }).join('') + '</div>';

    const shown = ranked.filter(function (i) {
      if (V.filter === 'action') return i.action.due && !i.quiet && i.level.key !== 'done';
      if (V.filter === 'waiting') return i.level.key !== 'done' && !(i.action.due && !i.quiet);
      if (V.filter === 'done') return i.level.key === 'done';
      return true;
    });
    h += shown.length ? '<ul class="cards">' + shown.map(function (i) { return letterCard(i); }).join('') + '</ul>' : '<p class="muted">No letters in this view.</p>';
    h += '<div class="btn-row"><a class="btn btn-primary" href="#/request/new">Add a letter</a></div></section>';
    return { title: 'My letters', html: h };
  };

  /* ---------- Add / edit a letter request ---------- */
  V.requestForm = function (id, params) {
    const st = S.get();
