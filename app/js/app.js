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
