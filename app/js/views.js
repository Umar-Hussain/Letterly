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

  /* ---------- Email draft ---------- */
  V.draft = function (id) {
    const st = S.get();
    const req = S.findRequest(id);
    if (!req) return V.notFound();
    const rec = S.findRecommender(req.recommenderId), app = S.findApplication(req.applicationId);
    const item = E.evaluate(req, { today: S.today(), rec: rec, app: app, resp: E.responsiveness(st, req.recommenderId, S.today()) });
    const kind = M.defaultKind(item);
    const d = M.build({ kind: kind, tone: 'warm', student: st.profile, rec: rec, app: app, req: req, mentionDeadline: true, offerMaterials: true, easyOut: true });

    let h = banners();
    h += '<p class="back"><a href="#/request/' + id + '">&larr; Back to this letter</a></p>';
    h += '<h1 id="page-title" tabindex="-1">Email to ' + esc(U.recName(rec)) + '</h1>';
    h += '<p class="lead">Letterly writes a polite first draft. Edit it, copy it, and send it from your own email. Nothing is sent from this page.</p>';
    if (!st.profile.name) h += '<div class="banner banner-warn" role="note">Your name is not set, so the email is signed "[Your name]". <a href="#/settings">Add your name in Settings</a>.</div>';
    h += '<form id="draft-form" data-form="draft" data-id="' + id + '" novalidate>' +
      '<fieldset class="group"><legend>Draft options</legend>' +
      UI.select({ id: 'kind', label: 'Type of email', value: kind, options: Object.keys(M.KINDS).map(function (k) { return { value: k, label: M.KINDS[k] }; }) }) +
      UI.select({ id: 'tone', label: 'Tone', value: 'warm', options: Object.keys(M.TONES).map(function (k) { return { value: k, label: M.TONES[k] }; }) }) +
      '<div class="checks"><label class="check"><input type="checkbox" id="mentionDeadline" checked> Mention the deadline</label>' +
      '<label class="check"><input type="checkbox" id="offerMaterials" checked> Offer to resend my materials</label>' +
      '<label class="check"><input type="checkbox" id="easyOut" checked> Make it easy to say no</label></div>' +
      '<p class="hint">Changing an option rewrites the draft below.</p></fieldset>' +
      '<div class="field"><label for="subject">Subject</label><input id="subject" type="text" value="' + esc(d.subject) + '" autocomplete="off"></div>' +
      '<div class="field"><label for="body">Message (you can edit this)</label><textarea id="body" rows="14">' + esc(d.body) + '</textarea></div>' +
      '<div class="btn-row"><button type="button" class="btn btn-primary" data-action="copy-draft">Copy email text</button>' +
      '<a class="btn btn-secondary" id="mailto-link" href="' + esc(M.mailto(rec.email, d.subject, d.body)) + '">Open in my email app</a></div>' +
      '<section class="panel" aria-labelledby="log-h"><h2 id="log-h">After you send it</h2><p>Tell Letterly so it can update your list and work out the next check-in.</p>' +
      '<button type="button" class="btn btn-secondary" data-action="log-sent" data-id="' + id + '">I sent it: log it</button></section></form>';
    return { title: 'Email to ' + U.recName(rec), html: h };
  };

  /* ---------- Recommenders ---------- */
  V.recommenders = function () {
    const st = S.get();
    const today = S.today();
    let h = banners() + '<h1 id="page-title" tabindex="-1">Recommenders</h1>';
    if (!st.recommenders.length) {
      h += '<section class="empty"><h2>No recommenders yet</h2><p>Add the teachers who are writing letters for you. You can also add them while logging a letter request.</p><a class="btn btn-primary" href="#/recommenders/new">Add a recommender</a></section>';
      return { title: 'Recommenders', html: h };
    }
    h += '<ul class="cards">' + st.recommenders.map(function (r) {
      const resp = E.responsiveness(st, r.id, today);
      const n = st.requests.filter(function (q) { return q.recommenderId === r.id; }).length;
      return '<li class="card"><h2 class="card-title">' + esc(U.recName(r)) + '</h2>' +
        '<p class="meta">' + esc(r.relationship || 'Relationship not set') + ' &middot; <a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a></p>' +
        (r.courses ? '<p>Courses: ' + esc(r.courses) + '</p>' : '') +
        '<p>' + esc(resp.label) + '. ' + U.plural(n, 'letter request') + '.</p>' +
        (r.notes ? '<p class="muted">' + esc(r.notes) + '</p>' : '') +
        '<div class="btn-row"><a class="btn btn-small btn-secondary" href="#/request/new?rec=' + encodeURIComponent(r.id) + '">Add a letter request</a>' +
        '<a class="btn btn-small btn-secondary" href="#/recommenders/' + r.id + '/edit">Edit</a>' +
        '<button type="button" class="btn btn-small btn-danger" data-action="delete-recommender" data-id="' + r.id + '">Delete</button></div></li>';
    }).join('') + '</ul><div class="btn-row"><a class="btn btn-primary" href="#/recommenders/new">Add a recommender</a></div>';
    return { title: 'Recommenders', html: h };
  };

  V.recommenderForm = function (id) {
    const editing = id ? S.findRecommender(id) : null;
    if (id && !editing) return V.notFound();
    const v = editing || { name: '', title: 'Dr.', salutation: '', email: '', relationship: '', courses: '', notes: '' };
    let h = banners() + '<p class="back"><a href="#/recommenders">&larr; Back to Recommenders</a></p>' +
      '<h1 id="page-title" tabindex="-1">' + (editing ? 'Edit recommender' : 'Add a recommender') + '</h1>' +
      '<form id="rec-form" data-form="recommender" data-id="' + esc(id || '') + '" novalidate>' +
      UI.field({ id: 'name', label: 'Name', required: true, value: v.name, placeholder: 'Maya Hassan' }) +
      UI.select({ id: 'title', label: 'Title', value: v.title, options: [{ value: '', label: 'None' }, { value: 'Dr.', label: 'Dr.' }, { value: 'Prof.', label: 'Prof.' }, { value: 'Mr.', label: 'Mr.' }, { value: 'Ms.', label: 'Ms.' }] }) +
      UI.field({ id: 'email', label: 'Email', required: true, type: 'email', value: v.email, placeholder: 'name@university.edu', autocomplete: 'off' }) +
      UI.field({ id: 'relationship', label: 'Relationship to you', value: v.relationship, hint: 'For example: thesis supervisor, course instructor, lab mentor.' }) +
      UI.field({ id: 'courses', label: 'Courses they taught you', value: v.courses, hint: 'Separate several courses with semicolons. The first one can appear in your request email.' }) +
      UI.field({ id: 'salutation', label: 'How you greet them in emails', value: v.salutation, hint: 'For example "Dr. Hassan". Leave empty and Letterly will use their title and last name.' }) +
      UI.field({ id: 'notes', label: 'Notes', multiline: true, value: v.notes }) +
      '<div class="btn-row"><button type="submit" class="btn btn-primary">' + (editing ? 'Save changes' : 'Save recommender') + '</button><a class="btn btn-ghost" href="#/recommenders">Cancel</a></div></form>';
    return { title: editing ? 'Edit recommender' : 'Add a recommender', html: h };
  };

  /* ---------- Applications ---------- */
  V.applications = function () {
    const st = S.get();
    const today = S.today();
    let h = banners() + '<h1 id="page-title" tabindex="-1">Programs</h1>';
    if (!st.applications.length) {
      h += '<section class="empty"><h2>No programs yet</h2><p>A program is one application: a university, a degree and a deadline.</p><a class="btn btn-primary" href="#/applications/new">Add a program</a></section>';
      return { title: 'Programs', html: h };
    }
    const apps = st.applications.slice().sort(function (a, b) { return U.diffDays(a.deadline, b.deadline); });
    h += '<ul class="cards">' + apps.map(function (a) {
      const reqs = st.requests.filter(function (q) { return q.applicationId === a.id; });
      const sub = reqs.filter(function (q) { return q.status === 'submitted'; }).length;
      const toAdd = Math.max(0, (a.lettersNeeded || 0) - reqs.filter(function (q) { return q.status !== 'declined'; }).length);
      const dl = U.diffDays(a.deadline, today);
      return '<li class="card"><h2 class="card-title">' + esc(a.program) + '</h2>' +
        '<p class="meta">' + esc(a.university) + ' &middot; ' + esc(a.degree) + '</p>' +
        '<p>Deadline <strong>' + esc(U.formatDate(a.deadline)) + '</strong> (' + esc(U.relDays(dl)) + ')</p>' +
        '<p>' + sub + ' of ' + a.lettersNeeded + ' letters submitted.' + (toAdd ? ' <strong>' + U.plural(toAdd, 'more request') + ' to add.</strong>' : '') + '</p>' +
        '<div class="btn-row"><a class="btn btn-small btn-secondary" href="#/request/new?app=' + encodeURIComponent(a.id) + '">Add a letter request</a>' +
        '<a class="btn btn-small btn-secondary" href="#/applications/' + a.id + '/edit">Edit</a>' +
        '<button type="button" class="btn btn-small btn-danger" data-action="delete-application" data-id="' + a.id + '">Delete</button></div></li>';
    }).join('') + '</ul><div class="btn-row"><a class="btn btn-primary" href="#/applications/new">Add a program</a></div>';
    return { title: 'Programs', html: h };
  };

  V.applicationForm = function (id) {
    const editing = id ? S.findApplication(id) : null;
    if (id && !editing) return V.notFound();
    const v = editing || { university: '', program: '', degree: "Master's", deadline: '', lettersNeeded: 3, portalUrl: '', notes: '' };
    let h = banners() + '<p class="back"><a href="#/applications">&larr; Back to Programs</a></p>' +
      '<h1 id="page-title" tabindex="-1">' + (editing ? 'Edit program' : 'Add a program') + '</h1>' +
      '<form id="app-form" data-form="application" data-id="' + esc(id || '') + '" novalidate>' +
      UI.field({ id: 'university', label: 'University', required: true, value: v.university, placeholder: 'Northbridge University' }) +
      UI.field({ id: 'program', label: 'Program', required: true, value: v.program, placeholder: 'MS Computer Science' }) +
      UI.select({ id: 'degree', label: 'Degree', value: v.degree, options: [{ value: "Master's", label: "Master's" }, { value: 'PhD', label: 'PhD' }, { value: 'Other', label: 'Other' }] }) +
      UI.field({ id: 'deadline', label: 'Deadline for the letters', required: true, value: v.deadline, inputmode: 'numeric', placeholder: 'YYYY-MM-DD', hint: 'Type the date as YYYY-MM-DD, for example ' + U.addDays(S.today(), 30) + '.' }) +
      UI.field({ id: 'lettersNeeded', label: 'Letters needed', value: String(v.lettersNeeded), inputmode: 'numeric', hint: 'How many recommendation letters this program asks for.' }) +
      UI.field({ id: 'portalUrl', label: 'Application portal link', value: v.portalUrl, type: 'url', placeholder: 'https://', hint: 'Used in reminder emails so your recommender can find the upload page.' }) +
      UI.field({ id: 'notes', label: 'Notes', multiline: true, value: v.notes }) +
      '<div class="btn-row"><button type="submit" class="btn btn-primary">' + (editing ? 'Save changes' : 'Save program') + '</button><a class="btn btn-ghost" href="#/applications">Cancel</a></div></form>';
    return { title: editing ? 'Edit program' : 'Add a program', html: h };
  };

  /* ---------- Settings ---------- */
  V.settings = function () {
    const st = S.get();
    const s = st.settings;
    const perm = LL.notify.permission();
    const permText = perm === 'unsupported' ? 'This browser does not support notifications.' : perm === 'granted' ? 'Browser notifications are allowed.' : perm === 'denied' ? 'Notifications are blocked in your browser settings. Allow them there to turn this on.' : 'Browser notifications are not allowed yet.';
    let h = banners() + '<h1 id="page-title" tabindex="-1">Settings</h1>';

    h += '<section aria-labelledby="me-h"><h2 id="me-h">Your details</h2><form data-form="profile" novalidate>' +
      UI.field({ id: 'pname', label: 'Your name', value: st.profile.name, hint: 'Used to sign your emails.', autocomplete: 'name' }) +
      UI.field({ id: 'pemail', label: 'Your email', value: st.profile.email, type: 'email', autocomplete: 'email' }) +
      '<div class="btn-row"><button type="submit" class="btn btn-primary">Save my details</button></div></form></section>';

    h += '<section aria-labelledby="rem-h"><h2 id="rem-h">Reminders</h2><p>Letterly never emails you. Reminders appear in this app, and optionally as one browser notification.</p>' +
      '<form data-form="reminders" novalidate><fieldset class="group"><legend>How often should Letterly nudge you?</legend>' +
      Object.keys(LL.notify.MODES).map(function (k) {
        return '<label class="check"><input type="radio" name="reminderMode" value="' + k + '"' + (s.reminderMode === k ? ' checked' : '') + '> ' + esc(LL.notify.MODES[k]) + '</label>';
      }).join('') + '</fieldset>' +
      '<p class="muted" id="perm-text">' + esc(permText) + ' Notifications only appear while Letterly is open in a browser tab.</p>' +
      '<div class="btn-row"><button type="submit" class="btn btn-primary">Save reminder settings</button>' +
      (s.browserNotify
        ? '<button type="button" class="btn btn-secondary" data-action="notify-off">Turn off browser notifications</button>'
        : '<button type="button" class="btn btn-secondary" data-action="notify-on"' + (perm === 'unsupported' || perm === 'denied' ? ' disabled' : '') + '>Allow browser notifications</button>') + '</div></form></section>';

    h += '<section aria-labelledby="date-h"><h2 id="date-h">Test date</h2><p>For demos and usability tests: pretend it is another day and watch the list re-rank. Leave empty to use the real date.</p>' +
      '<form data-form="testdate" novalidate>' + UI.field({ id: 'testDate', label: 'Pretend today is', value: s.testDate, inputmode: 'numeric', placeholder: 'YYYY-MM-DD', hint: 'Type the date as YYYY-MM-DD. Real today is ' + U.toISO(new Date()) + '.' }) +
      '<div class="btn-row"><button type="submit" class="btn btn-primary">Use this date</button><button type="button" class="btn btn-secondary" data-action="reset-date">Go back to the real date</button></div></form></section>';

    h += '<section aria-labelledby="data-h"><h2 id="data-h">Your data</h2><p>Everything is stored only in this browser on this device. Export a copy to back it up or move it.</p>' +
      '<div class="btn-row"><button type="button" class="btn btn-primary" data-action="export">Export my data</button>' +
      '<button type="button" class="btn btn-secondary" data-action="import-click">Import data from a file</button>' +
      '<input type="file" id="import-file" accept="application/json,.json" hidden>' +
      '<button type="button" class="btn btn-secondary" data-action="load-sample">Load sample data</button>' +
      '<button type="button" class="btn btn-danger" data-action="clear-all">Delete all my data</button></div>' +
      '<p class="muted">Importing replaces what is here. You can undo right afterwards.</p></section>';
    h += '<p><a href="#/how">How priority is worked out</a></p>';
    return { title: 'Settings', html: h };
  };

  /* ---------- How priority works ---------- */
  V.how = function () {
    const need = E.NEED;
    let h = banners() + '<h1 id="page-title" tabindex="-1">How priority is worked out</h1>' +
      '<p class="lead">Letterly uses simple rules you can check. There is no hidden scoring. Every card and every detail page shows the reason in plain words.</p>' +
      '<section aria-labelledby="h1"><h2 id="h1">1. Score from 0 to 100</h2><table class="table"><thead><tr><th scope="col">What counts</th><th scope="col">Points</th></tr></thead><tbody>' +
      '<tr><th scope="row">Deadline pressure (days to deadline minus days the letter usually needs)</th><td>No spare time or overdue: 50. Up to 3 spare days: 38. Up to 7: 26. Up to 14: 15. Up to 30: 6. More: 1.</td></tr>' +
      '<tr><th scope="row">Silence since your last message (asked or reminded)</th><td>2 days: 4. 4 days: 10. 7 days: 18. 10 days: 24. 14 days or more: 30.</td></tr>' +
      '<tr><th scope="row">Not asked yet</th><td>20</td></tr>' +
      '<tr><th scope="row">Agreed, but no news</th><td>5 days: 6. 10 days or more: 12.</td></tr>' +
      '<tr><th scope="row">How this recommender usually replies</th><td>Slow: 10. Unknown: 4. Average: 2. Fast: 0.</td></tr>' +
      '<tr><th scope="row">Recommender declined</th><td>30, plus deadline pressure for finding someone else</td></tr></tbody></table>' +
      '<p>Risk levels: 70 or more is <strong>Urgent</strong>, 50 or more <strong>High</strong>, 30 or more <strong>Medium</strong>, below that <strong>Low</strong>.</p></section>' +
      '<section aria-labelledby="h2"><h2 id="h2">2. Days a letter usually still needs (our assumption)</h2><p>Not asked yet: ' + need.not_asked + ' days. Asked or reminded: ' + need.asked + ' days. Agreed: ' + need.agreed + ' days. These are estimates, not facts about your recommender.</p></section>' +
      '<section aria-labelledby="h3"><h2 id="h3">3. Polite follow-up rules</h2><ul>' +
      '<li>Letterly never suggests writing again within ' + E.COOLDOWN + ' days of your last message. In the last 2 days before a deadline it allows 1 day.</li>' +
      '<li>It suggests a follow-up after ' + E.SILENCE.fast + ' days of silence for fast repliers, ' + E.SILENCE.slow + ' for slow ones and ' + E.SILENCE.average + ' for the rest. When time is short, after at most 4 days.</li>' +
      '<li>After ' + E.MAX_FOLLOWUPS + ' follow-ups it suggests lining up a backup recommender.</li>' +
      '<li>You can snooze or dismiss any suggestion. A dismissed suggestion returns only if the status changes.</li></ul></section>' +
      '<section aria-labelledby="h4"><h2 id="h4">4. What Letterly cannot know</h2><p>It cannot see your inbox or the application portal. It only knows what you tell it, so keep statuses up to date.</p></section>';
    return { title: 'How priority works', html: h };
  };

  V.notFound = function () {
    return { title: 'Not found', html: '<h1 id="page-title" tabindex="-1">We could not find that page</h1><p>It may have been deleted.</p><a class="btn btn-primary" href="#/">Go to My letters</a>' };
  };
})(window);
