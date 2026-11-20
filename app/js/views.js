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
    const editing = id ? S.findRequest(id) : null;
    if (id && !editing) return V.notFound();
    params = params || {};
    const v = editing || { recommenderId: params.rec || '', applicationId: params.app || '', status: 'asked', askedOn: '', notes: '' };
    const recOpts = [{ value: '', label: st.recommenders.length ? 'Choose a recommender' : 'No recommenders yet: add one below' }]
      .concat(st.recommenders.map(function (r) { return { value: r.id, label: U.recName(r) }; }))
      .concat([{ value: '__new', label: '+ Add a new recommender' }]);
    const appOpts = [{ value: '', label: st.applications.length ? 'Choose a program' : 'No programs yet: add one below' }]
      .concat(st.applications.map(function (a) { return { value: a.id, label: a.program + ', ' + a.university + ' (deadline ' + U.formatShort(a.deadline) + ')' }; }))
      .concat([{ value: '__new', label: '+ Add a new program' }]);
    const statusOpts = E.STATUS_ORDER.map(function (k) { return { value: k, label: E.STATUS[k].label }; });
    const example = U.addDays(S.today(), -3);
    const showDate = v.status !== 'not_asked';

    let h = banners();
    h += '<p class="back"><a href="#/' + (editing ? 'request/' + editing.id : '') + '">&larr; ' + (editing ? 'Back to this letter' : 'Back to My letters') + '</a></p>';
    h += '<h1 id="page-title" tabindex="-1">' + (editing ? 'Edit letter request' : 'Add a letter request') + '</h1>';
    h += '<p class="lead">One recommender, one letter, one program. It takes about a minute.</p>';
    h += '<form id="request-form" data-form="request" data-id="' + esc(editing ? editing.id : '') + '" novalidate>';
    h += '<fieldset class="group"><legend>Who and which program</legend>' +
      UI.select({ id: 'recommenderId', label: 'Recommender', required: true, value: v.recommenderId, options: recOpts }) +
      '<div class="subform" id="new-rec" hidden><p class="subform-title">New recommender</p>' +
      UI.field({ id: 'nr_name', label: 'Name', required: true, autocomplete: 'off', placeholder: 'Maya Hassan' }) +
      UI.select({ id: 'nr_title', label: 'Title', options: [{ value: '', label: 'None' }, { value: 'Dr.', label: 'Dr.' }, { value: 'Prof.', label: 'Prof.' }, { value: 'Mr.', label: 'Mr.' }, { value: 'Ms.', label: 'Ms.' }], value: 'Dr.' }) +
      UI.field({ id: 'nr_email', label: 'Email', required: true, type: 'email', placeholder: 'name@university.edu' }) +
      '</div>' +
      UI.select({ id: 'applicationId', label: 'Program', required: true, value: v.applicationId, options: appOpts }) +
      '<div class="subform" id="new-app" hidden><p class="subform-title">New program</p>' +
      UI.field({ id: 'na_university', label: 'University', required: true, placeholder: 'Northbridge University' }) +
      UI.field({ id: 'na_program', label: 'Program', required: true, placeholder: 'MS Computer Science' }) +
      UI.select({ id: 'na_degree', label: 'Degree', options: [{ value: "Master's", label: "Master's" }, { value: 'PhD', label: 'PhD' }], value: "Master's" }) +
      UI.field({ id: 'na_deadline', label: 'Deadline', required: true, hint: 'Type the date as YYYY-MM-DD, for example ' + U.addDays(S.today(), 30) + '.', inputmode: 'numeric', placeholder: 'YYYY-MM-DD' }) +
      '</div></fieldset>';
    h += '<fieldset class="group"><legend>Where it stands</legend>' +
      UI.select({ id: 'status', label: 'Status', required: true, value: v.status, options: statusOpts }) +
      '<div id="asked-wrap"' + (showDate ? '' : ' hidden') + '>' +
      UI.field({ id: 'askedOn', label: 'Date you sent the request email', required: true, hint: 'Type the date as YYYY-MM-DD, for example ' + example + '.', value: v.askedOn, inputmode: 'numeric', placeholder: 'YYYY-MM-DD' }) +
      '<button type="button" class="btn btn-small btn-secondary" data-action="fill-today" data-target="askedOn">Use today (' + esc(S.today()) + ')</button></div>' +
      UI.field({ id: 'notes', label: 'Notes', multiline: true, value: v.notes, hint: 'Anything you want to remember, for example "prefers email in the morning".' }) +
      '</fieldset>';
    h += '<div class="btn-row">' + (editing
      ? '<button type="submit" class="btn btn-primary" data-intent="finish">Save changes</button>'
      : '<button type="submit" class="btn btn-primary" data-intent="finish">Save and finish</button><button type="submit" class="btn btn-secondary" data-intent="another">Save, then add another</button>') +
      '<a class="btn btn-ghost" href="#/' + (editing ? 'request/' + editing.id : '') + '">Cancel</a></div></form>';
    return { title: editing ? 'Edit letter request' : 'Add a letter request', html: h };
  };

  /* ---------- Letter detail ---------- */
  V.requestDetail = function (id) {
    const st = S.get();
    const req = S.findRequest(id);
    if (!req) return V.notFound();
    const today = S.today();
    const rec = S.findRecommender(req.recommenderId), app = S.findApplication(req.applicationId);
    const resp = E.responsiveness(st, req.recommenderId, today);
    const item = E.evaluate(req, { today: today, rec: rec, app: app, resp: resp });
    const draftLabel = { ask: 'Write request email', follow_up: 'Write follow-up email', backup: 'Write follow-up email', remind_materials: 'Write reminder email' }[item.action.type];

    let h = banners();
    h += '<p class="back"><a href="#/">&larr; Back to My letters</a></p>';
    h += '<h1 id="page-title" tabindex="-1">' + esc(U.recName(rec)) + '</h1>';
    h += '<p class="lead">Letter for ' + (app ? esc(app.program) + ', ' + esc(app.university) : 'a program that was removed') + '</p>';
    h += '<div class="chips big-chips">' + UI.statusChip(item.status) + UI.riskChip(item.level) +
      (item.snoozed ? '<span class="chip chip-quiet">Snoozed until ' + esc(U.formatShort(req.snoozedUntil)) + '</span>' : '') +
      (item.dismissed ? '<span class="chip chip-quiet">Suggestion dismissed</span>' : '') + '</div>';
    if (req.followUps && req.followUps.length) h += '<p class="meta">Follow-up sent ' + esc(U.formatDate(req.followUps[req.followUps.length - 1].on)) + '.</p>';

    h += '<section class="panel level-' + item.level.key + '" aria-labelledby="now-h"><h2 id="now-h">What to do now</h2>' +
      '<p class="action-label">' + esc(item.action.label) + '</p><p>' + esc(item.reason) + '</p>';
    if (item.level.key !== 'done') {
      h += '<div class="btn-row">';
      if (draftLabel && item.action.due) h += '<a class="btn btn-primary" href="#/request/' + id + '/draft">' + draftLabel + '</a>';
      else if (item.action.type === 'replace') h += '<a class="btn btn-primary" href="#/request/new?app=' + encodeURIComponent(req.applicationId) + '">Add another recommender</a>';
      else h += '<a class="btn btn-secondary" href="#/request/' + id + '/draft">Write an email anyway</a>';
      h += '</div>';
      if (!item.action.due && item.action.type === 'wait') h += '<p class="muted">Letterly suggests waiting' + (item.nextCheck ? ' until ' + esc(U.formatDate(item.nextCheck)) : '') + ', but you can still write now if you prefer.</p>';
      if (item.quiet) {
        h += '<div class="btn-row"><button type="button" class="btn btn-secondary" data-action="unsnooze" data-id="' + id + '">Show this suggestion again</button></div>';
      } else if (item.action.due) {
        h += '<div class="btn-row" role="group" aria-label="Pause this suggestion">' +
          '<button type="button" class="btn btn-secondary" data-action="snooze" data-id="' + id + '" data-days="1">Snooze 1 day</button>' +
          '<button type="button" class="btn btn-secondary" data-action="snooze" data-id="' + id + '" data-days="3">Snooze 3 days</button>' +
          '<button type="button" class="btn btn-secondary" data-action="snooze" data-id="' + id + '" data-days="7">Snooze 1 week</button>' +
          '<button type="button" class="btn btn-ghost" data-action="dismiss" data-id="' + id + '">Dismiss suggestion</button></div>';
      }
    } else {
      h += '<div class="btn-row"><a class="btn btn-secondary" href="#/request/' + id + '/draft">Write a thank-you note</a></div>';
    }
    h += '</section>';

    h += '<section aria-labelledby="how-h" id="how"><details' + (g.location.hash.indexOf('#how') > -1 ? ' open' : '') + '><summary id="how-h">How was this worked out?</summary>' +
      (item.level.key === 'done' ? '<p>Submitted letters are not ranked.</p>' :
        '<p>Score <strong>' + item.score + ' out of 100</strong> gives <strong>' + esc(item.level.label) + ' risk</strong>. Each reason adds points:</p>' +
        '<table class="table"><thead><tr><th scope="col">Reason</th><th scope="col">Points</th><th scope="col">Details</th></tr></thead><tbody>' +
        item.factors.map(function (f) { return '<tr><th scope="row">' + esc(f.label) + '</th><td>+' + f.pts + '</td><td>' + esc(f.detail) + '</td></tr>'; }).join('') +
        '</tbody></table><p class="muted">The days a letter usually needs are our assumption. <a href="#/how">See all the rules</a>.</p>') +
      '</details></section>';

    h += '<section aria-labelledby="status-h"><h2 id="status-h">Update status</h2><p class="muted">Changes count from today. Use Edit to correct an earlier date.</p>' +
      '<div class="status-buttons" role="group" aria-label="Set status">' +
      E.STATUS_ORDER.map(function (k) {
        return '<button type="button" class="btn btn-secondary btn-status" data-action="set-status" data-id="' + id + '" data-status="' + k + '" aria-pressed="' + (req.status === k) + '"><span aria-hidden="true">' + E.STATUS[k].symbol + '</span> ' + esc(E.STATUS[k].label) + '</button>';
      }).join('') + '</div></section>';

    h += '<section aria-labelledby="facts-h"><h2 id="facts-h">Details</h2><dl class="facts">' +
      '<dt>Recommender</dt><dd>' + esc(U.recName(rec)) + (rec.relationship ? ' (' + esc(rec.relationship) + ')' : '') + '<br><a href="mailto:' + esc(rec.email) + '">' + esc(rec.email) + '</a></dd>' +
      (rec.courses ? '<dt>Courses taught</dt><dd>' + esc(rec.courses) + '</dd>' : '') +
      '<dt>How they reply</dt><dd>' + esc(resp.label) + '</dd>' +
      (app ? '<dt>Deadline</dt><dd>' + esc(U.formatDate(app.deadline)) + ' (' + esc(U.relDays(item.daysLeft)) + ')' + (app.portalUrl ? '<br><a href="' + esc(app.portalUrl) + '" rel="noopener" target="_blank">Application portal</a>' : '') + '</dd>' : '') +
      (req.askedOn ? '<dt>Request email sent</dt><dd>' + esc(U.formatDate(req.askedOn)) + '</dd>' : '') +
      (req.notes ? '<dt>Notes</dt><dd>' + esc(req.notes) + '</dd>' : '') + '</dl></section>';

    const hist = (req.history || []).slice().reverse();
    h += '<section aria-labelledby="hist-h"><h2 id="hist-h">History</h2>' +
      (hist.length ? '<ol class="timeline">' + hist.map(function (x) { return '<li><span class="when">' + esc(U.formatDate(x.on)) + '</span> ' + esc(E.STATUS[x.status] ? E.STATUS[x.status].label : x.status) + (x.note ? ': ' + esc(x.note) : '') + '</li>'; }).join('') + '</ol>' : '<p class="muted">No history yet.</p>') + '</section>';

    h += '<div class="btn-row"><a class="btn btn-secondary" href="#/request/' + id + '/edit">Edit</a>' +
      '<button type="button" class="btn btn-danger" data-action="delete-request" data-id="' + id + '">Delete this letter</button></div>';
    return { title: U.recName(rec) + ' letter', html: h };
  };
