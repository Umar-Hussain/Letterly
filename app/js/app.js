/* Letterly - router and event handling. */
(function () {
  const LL = window.LL;
  const U = LL.util, S = LL.store, V = LL.views, UI = LL.ui, E = LL.engine, M = LL.emails;
  const main = document.getElementById('main');

  /* ---------- Router ---------- */
  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '').split('#')[0];
    const qi = raw.indexOf('?');
    const path = qi > -1 ? raw.slice(0, qi) : raw;
    const params = {};
    new URLSearchParams(qi > -1 ? raw.slice(qi + 1) : '').forEach(function (v, k) { params[k] = v; });
    return { parts: path.split('/').filter(Boolean), params: params };
  }

  function viewFor(r) {
    const p = r.parts;
    if (!p.length) return V.dashboard();
    if (p[0] === 'request') {
      if (p[1] === 'new') return V.requestForm(null, r.params);
      if (p[2] === 'edit') return V.requestForm(p[1], r.params);
      if (p[2] === 'draft') return V.draft(p[1]);
      return V.requestDetail(p[1]);
    }
    if (p[0] === 'recommenders') return p[1] === 'new' ? V.recommenderForm(null) : p[2] === 'edit' ? V.recommenderForm(p[1]) : V.recommenders();
    if (p[0] === 'applications') return p[1] === 'new' ? V.applicationForm(null) : p[2] === 'edit' ? V.applicationForm(p[1]) : V.applications();
    if (p[0] === 'settings') return V.settings();
    if (p[0] === 'how') return V.how();
    return V.notFound();
  }

  /** Draw the current screen. focus: 'title' (new screen) or a selector to keep focus on after an in-place update. */
  function render(focus) {
    const r = parseHash();
    const view = viewFor(r);
    main.innerHTML = view.html;
    document.title = view.title + ' – Letterly';
    const section = r.parts[0] || 'letters';
    const map = { '': 'letters', request: 'letters', recommenders: 'recommenders', applications: 'applications', settings: 'settings', how: 'settings' };
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === (map[r.parts[0] || ''] || 'letters')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    initScreen(r);
    if (focus && focus !== 'title') {
      const el = main.querySelector(focus);
      if (el) { el.focus(); return; }
    }
    if (focus === 'title') {
      const h1 = document.getElementById('page-title');
      if (h1) h1.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  function go(hash) {
    if (location.hash === hash) render('title'); else location.hash = hash;
  }

  window.addEventListener('hashchange', function () { render('title'); });

  /* ---------- Screen set-up after drawing ---------- */
  function initScreen(r) {
    if (r.parts[0] === 'request' && (r.parts[1] === 'new' || r.parts[2] === 'edit')) syncRequestForm();
    if (r.parts[0] === 'request' && r.parts[2] === 'draft') snapshotDraft();
  }

  function syncRequestForm() {
    const f = document.getElementById('request-form');
    if (!f) return;
    f.querySelector('#new-rec').hidden = f.querySelector('#recommenderId').value !== '__new';
    f.querySelector('#new-app').hidden = f.querySelector('#applicationId').value !== '__new';
    f.querySelector('#asked-wrap').hidden = f.querySelector('#status').value === 'not_asked';
  }

  /* ---------- Email draft helpers ---------- */
  let prevDraft = null;
  function draftCtx() {
    const f = document.getElementById('draft-form');
    const req = S.findRequest(f.dataset.id);
    return { f: f, req: req, rec: S.findRecommender(req.recommenderId), app: S.findApplication(req.applicationId) };
  }
  function draftControls() {
    return {
      kind: document.getElementById('kind').value, tone: document.getElementById('tone').value,
      mentionDeadline: document.getElementById('mentionDeadline').checked,
      offerMaterials: document.getElementById('offerMaterials').checked,
      easyOut: document.getElementById('easyOut').checked
    };
  }
  function snapshotDraft() { prevDraft = draftControls(); }
  function restoreDraft() {
    if (!prevDraft) return;
    document.getElementById('kind').value = prevDraft.kind;
    document.getElementById('tone').value = prevDraft.tone;
    ['mentionDeadline', 'offerMaterials', 'easyOut'].forEach(function (k) { document.getElementById(k).checked = prevDraft[k]; });
  }
  function updateMailto() {
    const c = draftCtx();
    document.getElementById('mailto-link').href = M.mailto(c.rec.email, document.getElementById('subject').value, document.getElementById('body').value);
  }
  function regenerate() {
    const c = draftCtx();
    const d = M.build(Object.assign({ student: S.get().profile, rec: c.rec, app: c.app, req: c.req }, draftControls()));
    document.getElementById('subject').value = d.subject;
    const body = document.getElementById('body');
    body.value = d.body;
    body.dataset.dirty = '';
    snapshotDraft();
    updateMailto();
  }

  /* ---------- Clicks ---------- */
  document.addEventListener('click', function (ev) {
    if (ev.target.closest('.skip')) { ev.preventDefault(); main.focus(); return; }
    const ff = ev.target.closest('[data-focus-field]');
    if (ff) {
      ev.preventDefault();
      const el = document.getElementById(ff.dataset.focusField);
      if (el) el.focus();
      return;
    }
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const a = btn.dataset.action, id = btn.dataset.id;

    if (a === 'filter') { V.filter = btn.dataset.filter; render('[data-filter="' + V.filter + '"]'); return; }

    if (a === 'snooze') {
      const days = Number(btn.dataset.days);
      const undo = S.snooze(id, days);
      UI.undoToast('Snoozed until ' + U.formatDate(U.addDays(S.today(), days)) + '.', function () { undo(); render(); });
      render('#page-title');
      return;
    }
    if (a === 'dismiss') {
      const undo = S.dismiss(id);
      UI.undoToast('Suggestion dismissed. It comes back if the status changes.', function () { undo(); render(); });
      render('#page-title');
      return;
    }
    if (a === 'unsnooze') {
      S.unsnooze(id);
      UI.toast('The suggestion is back.');
      render('#page-title');
      return;
    }
    if (a === 'set-status') {
      const req = S.findRequest(id);
      if (req.status === btn.dataset.status) { UI.toast('Status is already "' + E.STATUS[req.status].label + '".'); return; }
      const st = btn.dataset.status;
      const undo = S.setStatus(id, st);
      UI.undoToast('Status changed to "' + E.STATUS[st].label + '". The list has been re-ranked.', function () { undo(); render(); });
      render('[data-action="set-status"][data-status="' + st + '"]');
      return;
    }
    if (a === 'delete-request') {
      const undo = S.deleteRequest(id);
      go('#/');
      UI.undoToast('Letter deleted.', function () { undo(); render(); });
      return;
    }
    if (a === 'delete-recommender' || a === 'delete-application') {
      const isRec = a === 'delete-recommender';
      const n = S.get().requests.filter(function (q) { return (isRec ? q.recommenderId : q.applicationId) === id; }).length;
      const name = isRec ? U.recName(S.findRecommender(id)) : S.findApplication(id).program;
      UI.confirm({
        title: 'Delete ' + name + '?',
        message: n ? 'This also deletes ' + U.plural(n, 'letter request') + ' linked to it. You can undo right after.' : 'You can undo right after.',
        confirmLabel: 'Delete', cancelLabel: 'Keep it', danger: true
      }).then(function (ok) {
        if (!ok) return;
        const undo = isRec ? S.deleteRecommender(id) : S.deleteApplication(id);
        render('title');
        UI.undoToast(name + ' deleted.', function () { undo(); render(); });
      });
      return;
    }
    if (a === 'fill-today') {
      const el = document.getElementById(btn.dataset.target);
      el.value = S.today(); el.focus();
      return;
    }
    if (a === 'copy-draft') {
      const text = 'Subject: ' + document.getElementById('subject').value + '\n\n' + document.getElementById('body').value;
      Promise.resolve(UI.copyText(text)).then(function (ok) {
        UI.toast(ok ? 'Email copied. Paste it into your email app.' : 'Could not copy. Select the text and copy it yourself.', { kind: ok ? '' : 'error' });
      });
      return;
    }
    if (a === 'log-sent') {
      const kind = document.getElementById('kind').value;
      const c = draftCtx();
      const undo = S.logSent(id, kind);
      go('#/');
      UI.undoToast('Logged: ' + (kind === 'ask' ? 'request' : kind === 'thanks' ? 'thank-you' : 'follow-up') + ' to ' + U.recName(c.rec) + ' on ' + U.formatDate(S.today()) + '.', function () { undo(); render(); });
      return;
    }
    if (a === 'export') {
      UI.download('letterly-backup-' + S.today() + '.json', S.exportJSON());
      UI.toast('Your data was saved as a file in your downloads.');
      return;
    }
    if (a === 'import-click') { document.getElementById('import-file').click(); return; }
    if (a === 'load-sample') {
      const has = S.get().requests.length || S.get().recommenders.length || S.get().applications.length;
      const run = function () { const undo = S.loadSample(); go('#/'); UI.undoToast('Sample data loaded.', function () { undo(); render(); }); };
      if (!has) { run(); return; }
      UI.confirm({ title: 'Replace your data with sample data?', message: 'Your current letters, recommenders and programs will be replaced. You can undo right after.', confirmLabel: 'Load sample data', cancelLabel: 'Keep my data', danger: true }).then(function (ok) { if (ok) run(); });
      return;
    }
    if (a === 'clear-all') {
      UI.confirm({ title: 'Delete all data?', message: 'This removes every recommender, program and letter in this browser. Export first if you want a copy. You can undo right after.', confirmLabel: 'Delete everything', cancelLabel: 'Keep my data', danger: true }).then(function (ok) {
        if (!ok) return;
        const undo = S.clearAll();
        go('#/');
        UI.undoToast('All data deleted.', function () { undo(); render(); });
      });
      return;
    }
    if (a === 'notify-on') {
      LL.notify.requestPermission().then(function (p) {
        if (p === 'granted') { S.updateSettings({ browserNotify: true }); UI.toast('Browser notifications are on.'); }
        else UI.toast('Notifications were not allowed, so Letterly will only remind you inside the app.', { kind: 'error' });
        render('#page-title');
      });
      return;
    }
    if (a === 'notify-off') { S.updateSettings({ browserNotify: false }); UI.toast('Browser notifications are off.'); render('#page-title'); return; }
    if (a === 'reset-date') { S.updateSettings({ testDate: '' }); UI.toast('Using the real date again.'); render('#page-title'); return; }
  });

  /* ---------- Changes ---------- */
  document.addEventListener('change', function (ev) {
    const t = ev.target;
    if (t.id === 'recommenderId' || t.id === 'applicationId' || t.id === 'status') { syncRequestForm(); return; }
    if (t.id === 'import-file') { importFile(t); return; }
    if (t.closest('#draft-form') && ['kind', 'tone', 'mentionDeadline', 'offerMaterials', 'easyOut'].indexOf(t.id) > -1) {
      const body = document.getElementById('body');
      if (body.dataset.dirty === '1') {
        UI.confirm({ title: 'Replace your edits?', message: 'Changing this option rewrites the email, and your edits will be lost.', confirmLabel: 'Rewrite the draft', cancelLabel: 'Keep my edits', danger: true }).then(function (ok) {
          if (ok) regenerate(); else restoreDraft();
        });
      } else regenerate();
    }
  });

  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'body' || ev.target.id === 'subject') {
      document.getElementById('body').dataset.dirty = '1';
      updateMailto();
    }
  });

  function importFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = function () { UI.toast('Could not read that file.', { kind: 'error' }); };
    reader.onload = function () {
      const text = String(reader.result);
      let check;
      try { check = S.validateImport(JSON.parse(text)); } catch (e) { check = { ok: false, error: 'This file is not valid JSON. Choose a file that was exported from Letterly.' }; }
      input.value = '';
      if (!check.ok) { UI.toast('Import failed: ' + check.error, { kind: 'error' }); return; }
      UI.confirm({
        title: 'Replace your data with this file?',
        message: 'The file has ' + U.plural(check.state.requests.length, 'letter request') + ', ' + U.plural(check.state.recommenders.length, 'recommender') + ' and ' + U.plural(check.state.applications.length, 'program') + '. Your current data will be replaced. You can undo right after.',
        confirmLabel: 'Replace my data', cancelLabel: 'Keep my data', danger: true
      }).then(function (ok) {
        if (!ok) return;
        const res = S.importJSON(text);
        go('#/');
        UI.undoToast('Imported ' + U.plural(res.counts.requests, 'letter request') + '.', function () { res.undo(); render(); });
      });
    };
    reader.readAsText(file);
  }

  /* ---------- Form submits ---------- */
  document.addEventListener('submit', function (ev) {
    const f = ev.target.closest('form[data-form]');
    if (!f) return;
    ev.preventDefault();
    const kind = f.dataset.form;
    const raw = UI.readForm(f);

    if (kind === 'draft') return;

    if (kind === 'request') {
      const editId = f.dataset.id;
      const newRec = raw.recommenderId === '__new', newApp = raw.applicationId === '__new';
      const errors = {};
      if (newRec) {
        const re = S.validateRecommender({ name: raw.nr_name, email: raw.nr_email });
        if (re.name) errors.nr_name = re.name;
        if (re.email) errors.nr_email = re.email;
      }
      if (newApp) {
        const ae = S.validateApplication({ university: raw.na_university, program: raw.na_program, deadline: raw.na_deadline, lettersNeeded: '' });
        if (ae.university) errors.na_university = ae.university;
        if (ae.program) errors.na_program = ae.program;
        if (ae.deadline) errors.na_deadline = ae.deadline;
      }
      const v = { recommenderId: raw.recommenderId, applicationId: raw.applicationId, status: raw.status, askedOn: raw.askedOn, notes: raw.notes, newRecommender: newRec, newApplication: newApp };
      Object.assign(errors, S.validateRequest(v, editId || null));
      if (Object.keys(errors).length) { UI.showErrors(f, errors); return; }
      if (newRec) v.recommenderId = S.addRecommender({ name: raw.nr_name, title: raw.nr_title, email: raw.nr_email }, true).id;
      if (newApp) v.applicationId = S.addApplication({ university: raw.na_university, program: raw.na_program, degree: raw.na_degree, deadline: raw.na_deadline, lettersNeeded: 3 }, true).id;
      const rec = S.findRecommender(v.recommenderId), app = S.findApplication(v.applicationId);
      if (editId) S.updateRequest(editId, v); else S.addRequest(v);
      const msg = U.recName(rec) + ' for ' + app.program + ' was saved.';
      const intent = ev.submitter && ev.submitter.dataset.intent;
      if (intent === 'another') { go('#/request/new?app=' + encodeURIComponent(v.applicationId)); UI.toast(msg + ' Add the next one below.'); }
      else { go(editId ? '#/request/' + editId : '#/'); UI.toast(msg); }
      return;
    }

    if (kind === 'recommender') {
      const errors = S.validateRecommender(raw);
      if (Object.keys(errors).length) { UI.showErrors(f, errors); return; }
      if (f.dataset.id) S.updateRecommender(f.dataset.id, raw); else S.addRecommender(raw);
      go('#/recommenders');
      UI.toast(U.recName(raw) + ' was saved.');
      return;
    }

    if (kind === 'application') {
      const errors = S.validateApplication(raw);
      if (Object.keys(errors).length) { UI.showErrors(f, errors); return; }
      if (f.dataset.id) S.updateApplication(f.dataset.id, raw); else S.addApplication(raw);
      go('#/applications');
      UI.toast(raw.program + ' was saved.');
      return;
    }

    if (kind === 'profile') {
      if (raw.pemail && !U.isEmail(raw.pemail)) { UI.showErrors(f, { pemail: 'This email address looks incomplete. Use the form name@example.com.' }); return; }
      UI.clearErrors(f);
      S.updateProfile({ name: raw.pname.trim(), email: raw.pemail.trim() });
      UI.toast('Your details were saved.');
      return;
    }

    if (kind === 'reminders') {
      S.updateSettings({ reminderMode: raw.reminderMode || 'daily' });
      UI.toast('Reminder settings saved.');
      return;
    }

    if (kind === 'testdate') {
      const t = (raw.testDate || '').trim();
      if (t && !U.isValidDate(t)) { UI.showErrors(f, { testDate: 'This is not a real date. Use YYYY-MM-DD, for example ' + U.toISO(new Date()) + '.' }); return; }
      UI.clearErrors(f);
      S.updateSettings({ testDate: t });
      UI.toast(t ? 'Pretending today is ' + U.formatDate(t) + '.' : 'Using the real date.');
      render('#page-title');
    }
  });

  /* ---------- Start ---------- */
  S.init();
  render('title');
  LL.notify.check();
  setInterval(function () { LL.notify.check(); }, 30 * 60 * 1000);
})();
