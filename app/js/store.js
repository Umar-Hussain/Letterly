/* Letterly - data store.
   Everything is kept in the browser's localStorage (no server). If storage is
   blocked, the app still works for the session and tells the user. */
(function (g) {
  const LL = (g.LL = g.LL || {});
  const U = LL.util;
  const S = (LL.store = {});
  const KEY = 'letterly.v1';
  let state = null;
  const listeners = [];
  S.persistent = true;

  /* ---------- State basics ---------- */
  function blank() {
    return {
      version: 1,
      meta: { sample: false },
      profile: { name: '', email: '' },
      settings: { reminderMode: 'daily', browserNotify: false, lastNudgeDay: '', testDate: '' },
      recommenders: [], applications: [], requests: []
    };
  }

  S.get = function () { return state; };

  /** "Today" for the whole app. A test date can be set in Settings for demos and usability tests. */
  S.today = function () {
    const t = state && state.settings.testDate;
    return t && U.isValidDate(t) ? t : U.toISO(new Date());
  };

  S.subscribe = function (fn) { listeners.push(fn); };

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); S.persistent = true; }
    catch (e) { S.persistent = false; }
    listeners.forEach(function (fn) { fn(); });
  }
  S.save = save;

  S.init = function () {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { S.persistent = false; }
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const check = S.validateImport(parsed);
        if (check.ok) { state = check.state; return; }
      } catch (e) { /* fall through to sample data */ }
    }
    state = S.sampleData();
    save();
  };

  /* ---------- Sample data (dates are relative to today so the demo always works) ---------- */
  S.sampleData = function () {
    const t = U.toISO(new Date());
    const d = function (n) { return U.addDays(t, n); };
    const s = blank();
    s.meta.sample = true;
    s.profile = { name: 'Alex Rahman', email: 'alex.rahman@example.com' };
    s.recommenders = [
      { id: 'rec_hassan', name: 'Maya Hassan', title: 'Dr.', salutation: '', email: 'maya.hassan@example.edu', relationship: 'Thesis supervisor', courses: 'CS3014 Applied HCI; CS2001 Data Structures', notes: 'Travels to conferences often.' },
      { id: 'rec_ortiz', name: 'Daniel Ortiz', title: 'Prof.', salutation: '', email: 'd.ortiz@example.edu', relationship: 'Course instructor', courses: 'MATH2101 Linear Algebra', notes: '' },
      { id: 'rec_nair', name: 'Priya Nair', title: 'Dr.', salutation: '', email: 'priya.nair@example.edu', relationship: 'Research lab mentor', courses: 'Machine Learning Lab', notes: '' },
      { id: 'rec_siddiqui', name: 'Omar Siddiqui', title: 'Dr.', salutation: '', email: 'omar.siddiqui@example.edu', relationship: 'Internship supervisor', courses: '', notes: '' }
    ];
    s.applications = [
      { id: 'app_north', university: 'Northbridge University', program: 'MS Computer Science', degree: "Master's", deadline: d(12), lettersNeeded: 3, portalUrl: '', notes: '' },
      { id: 'app_lake', university: 'Lakeshire Institute', program: 'PhD Human-Computer Interaction', degree: 'PhD', deadline: d(18), lettersNeeded: 3, portalUrl: '', notes: '' },
      { id: 'app_east', university: 'Eastfield University', program: 'MS Data Science', degree: "Master's", deadline: d(6), lettersNeeded: 2, portalUrl: '', notes: '' },
      { id: 'app_west', university: 'Westgate University', program: 'PhD Artificial Intelligence', degree: 'PhD', deadline: d(40), lettersNeeded: 3, portalUrl: '', notes: '' }
    ];
    s.requests = [
      { id: 'req_1', recommenderId: 'rec_hassan', applicationId: 'app_north', status: 'asked', askedOn: d(-9), repliedOn: '', agreedOn: '', submittedOn: '', followUps: [], snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: d(-9),
        history: [{ on: d(-9), status: 'asked', note: 'Request email sent' }] },
      { id: 'req_2', recommenderId: 'rec_ortiz', applicationId: 'app_north', status: 'agreed', askedOn: d(-14), repliedOn: d(-12), agreedOn: d(-12), submittedOn: '', followUps: [], snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: d(-14),
        history: [{ on: d(-14), status: 'asked', note: 'Request email sent' }, { on: d(-12), status: 'agreed', note: 'Said yes' }] },
      { id: 'req_3', recommenderId: 'rec_nair', applicationId: 'app_north', status: 'reminded', askedOn: d(-10), repliedOn: '', agreedOn: '', submittedOn: '', followUps: [{ on: d(-3), note: 'Gentle reminder sent' }], snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: d(-10),
        history: [{ on: d(-10), status: 'asked', note: 'Request email sent' }, { on: d(-3), status: 'reminded', note: 'Gentle reminder sent' }] },
      { id: 'req_4', recommenderId: 'rec_hassan', applicationId: 'app_lake', status: 'not_asked', askedOn: '', repliedOn: '', agreedOn: '', submittedOn: '', followUps: [], snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: d(-2),
        history: [{ on: d(-2), status: 'not_asked', note: 'Added to the list' }] },
      { id: 'req_5', recommenderId: 'rec_ortiz', applicationId: 'app_east', status: 'asked', askedOn: d(-5), repliedOn: '', agreedOn: '', submittedOn: '', followUps: [], snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: d(-5),
        history: [{ on: d(-5), status: 'asked', note: 'Request email sent' }] },
      { id: 'req_6', recommenderId: 'rec_nair', applicationId: 'app_east', status: 'submitted', askedOn: d(-20), repliedOn: d(-17), agreedOn: d(-17), submittedOn: d(-2), followUps: [], snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: d(-20),
        history: [{ on: d(-20), status: 'asked', note: 'Request email sent' }, { on: d(-17), status: 'agreed', note: 'Said yes' }, { on: d(-2), status: 'submitted', note: 'Portal shows submitted' }] },
      { id: 'req_7', recommenderId: 'rec_hassan', applicationId: 'app_west', status: 'not_asked', askedOn: '', repliedOn: '', agreedOn: '', submittedOn: '', followUps: [], snoozedUntil: '', dismissedStatus: '', notes: '', createdOn: d(-2),
        history: [{ on: d(-2), status: 'not_asked', note: 'Added to the list' }] },
      { id: 'req_8', recommenderId: 'rec_siddiqui', applicationId: 'app_lake', status: 'declined', askedOn: d(-6), repliedOn: d(-1), agreedOn: '', submittedOn: '', followUps: [], snoozedUntil: '', dismissedStatus: '', notes: 'Too busy this term.', createdOn: d(-6),
        history: [{ on: d(-6), status: 'asked', note: 'Request email sent' }, { on: d(-1), status: 'declined', note: 'Replied: too busy' }] }
    ];
    return s;
  };

  /* ---------- Validation ---------- */
  S.validateRecommender = function (v) {
    const e = {};
    if (!String(v.name || '').trim()) e.name = 'Enter the recommender’s name, for example "Maya Hassan".';
    if (!String(v.email || '').trim()) e.email = 'Enter their email address, for example name@university.edu.';
    else if (!U.isEmail(v.email)) e.email = 'This email address looks incomplete. Use the form name@university.edu.';
    return e;
  };

  S.validateApplication = function (v) {
    const e = {};
    if (!String(v.university || '').trim()) e.university = 'Enter the university name.';
    if (!String(v.program || '').trim()) e.program = 'Enter the program, for example "MS Computer Science".';
    if (!String(v.deadline || '').trim()) e.deadline = 'Enter the deadline as YYYY-MM-DD, for example 2026-12-15.';
    else if (!U.isValidDate(v.deadline)) e.deadline = 'This is not a real date. Use YYYY-MM-DD, for example 2026-12-15.';
    const n = Number(v.lettersNeeded);
    if (v.lettersNeeded !== '' && v.lettersNeeded != null && (!Number.isInteger(n) || n < 1 || n > 10)) e.lettersNeeded = 'Enter a whole number from 1 to 10.';
    return e;
  };

  /** v: request fields. editingId: id being edited (to ignore itself in the duplicate check). */
  S.validateRequest = function (v, editingId) {
    const e = {};
    if (!v.recommenderId) e.recommenderId = 'Choose a recommender, or add a new one.';
    if (!v.applicationId) e.applicationId = 'Choose a program, or add a new one.';
    if (!S.STATUSES.includes(v.status)) e.status = 'Choose a status.';
    if (v.status && v.status !== 'not_asked') {
      if (!String(v.askedOn || '').trim()) e.askedOn = 'Enter the date you sent the request email (YYYY-MM-DD). Not sent yet? Choose "Not asked yet".';
      else if (!U.isValidDate(v.askedOn)) e.askedOn = 'This is not a real date. Use YYYY-MM-DD, for example 2026-11-20.';
      else if (U.diffDays(v.askedOn, S.today()) > 0) e.askedOn = 'This date is in the future. Enter the day you actually sent the email.';
    }
    if (v.recommenderId && v.applicationId && !v.newRecommender && !v.newApplication) {
      const dup = state.requests.find(function (r) {
        return r.id !== editingId && r.recommenderId === v.recommenderId && r.applicationId === v.applicationId;
      });
      if (dup) e.recommenderId = 'You already have a request for this recommender and program. Open it from My letters to change it.';
    }
    return e;
  };

  S.STATUSES = ['not_asked', 'asked', 'reminded', 'agreed', 'submitted', 'declined'];

  /* ---------- Undo ---------- */
  /** Runs fn, then returns a function that restores the state from before it ran. */
  S.undoable = function (fn) {
    const before = U.deepCopy(state);
    fn();
    return function () { state = before; save(); };
  };

  /* ---------- Recommenders / applications ---------- */
  function clean(o, keys) { const r = {}; keys.forEach(function (k) { r[k] = typeof o[k] === 'string' ? o[k].trim() : (o[k] == null ? '' : o[k]); }); return r; }

  S.addRecommender = function (v, silent) {
    const r = Object.assign({ id: U.uid('rec') }, clean(v, ['name', 'title', 'salutation', 'email', 'relationship', 'courses', 'notes']));
    state.recommenders.push(r);
    if (!silent) save();
    return r;
  };
  S.updateRecommender = function (id, v) {
    const r = S.findRecommender(id);
    Object.assign(r, clean(v, ['name', 'title', 'salutation', 'email', 'relationship', 'courses', 'notes']));
    save();
  };
  S.deleteRecommender = function (id) {
    return S.undoable(function () {
      state.recommenders = state.recommenders.filter(function (r) { return r.id !== id; });
      state.requests = state.requests.filter(function (r) { return r.recommenderId !== id; });
      save();
    });
  };

  S.addApplication = function (v, silent) {
    const a = Object.assign({ id: U.uid('app') }, clean(v, ['university', 'program', 'degree', 'deadline', 'portalUrl', 'notes']));
    a.lettersNeeded = v.lettersNeeded === '' || v.lettersNeeded == null ? 3 : Number(v.lettersNeeded);
    state.applications.push(a);
    if (!silent) save();
    return a;
  };
  S.updateApplication = function (id, v) {
    const a = S.findApplication(id);
    Object.assign(a, clean(v, ['university', 'program', 'degree', 'deadline', 'portalUrl', 'notes']));
    a.lettersNeeded = v.lettersNeeded === '' || v.lettersNeeded == null ? 3 : Number(v.lettersNeeded);
    save();
  };
  S.deleteApplication = function (id) {
    return S.undoable(function () {
      state.applications = state.applications.filter(function (a) { return a.id !== id; });
      state.requests = state.requests.filter(function (r) { return r.applicationId !== id; });
      save();
    });
  };

  S.findRecommender = function (id) { return state.recommenders.find(function (r) { return r.id === id; }); };
  S.findApplication = function (id) { return state.applications.find(function (a) { return a.id === id; }); };
  S.findRequest = function (id) { return state.requests.find(function (r) { return r.id === id; }); };

  /* ---------- Requests ---------- */
  function applyStatusDates(req, status, on) {
    req.status = status;
    if (status === 'not_asked') { req.askedOn = ''; }
    if (status === 'asked' && !req.askedOn) req.askedOn = on;
    if (status === 'agreed') { req.agreedOn = on; req.repliedOn = req.repliedOn || on; if (!req.askedOn) req.askedOn = on; }
    if (status === 'declined') { req.repliedOn = req.repliedOn || on; if (!req.askedOn) req.askedOn = on; }
    if (status === 'submitted') { req.submittedOn = on; if (!req.askedOn) req.askedOn = on; }
    if (status === 'reminded' && !req.askedOn) req.askedOn = on;
    // A new status makes any earlier snooze or dismissal out of date.
    req.snoozedUntil = ''; req.dismissedStatus = '';
  }

  S.addRequest = function (v) {
    const today = S.today();
    const req = {
      id: U.uid('req'), recommenderId: v.recommenderId, applicationId: v.applicationId, status: v.status,
      askedOn: v.status === 'not_asked' ? '' : String(v.askedOn || '').trim(),
      repliedOn: '', agreedOn: '', submittedOn: '', followUps: [], snoozedUntil: '', dismissedStatus: '',
      notes: String(v.notes || '').trim(), createdOn: today, history: []
    };
    if (v.status === 'agreed') { req.agreedOn = today; req.repliedOn = today; }
    if (v.status === 'declined') { req.repliedOn = today; }
    if (v.status === 'submitted') { req.submittedOn = today; }
    if (v.status === 'reminded') { req.followUps.push({ on: today, note: 'Reminder sent' }); }
    req.history.push({ on: today, status: v.status, note: 'Added to Letterly' });
    state.requests.push(req);
    save();
    return req;
  };

  S.updateRequest = function (id, v) {
    const req = S.findRequest(id);
    const changed = req.status !== v.status;
    req.recommenderId = v.recommenderId;
    req.applicationId = v.applicationId;
    req.notes = String(v.notes || '').trim();
    if (changed) {
      applyStatusDates(req, v.status, S.today());
      req.history.push({ on: S.today(), status: v.status, note: 'Edited' });
    }
    if (v.status !== 'not_asked') req.askedOn = String(v.askedOn || '').trim();
    save();
  };

  S.deleteRequest = function (id) {
    return S.undoable(function () {
      state.requests = state.requests.filter(function (r) { return r.id !== id; });
      save();
    });
  };

  /** Change status as of today (or the given date). Returns an undo function. */
  S.setStatus = function (id, status, note) {
    return S.undoable(function () {
      const req = S.findRequest(id);
      const on = S.today();
      applyStatusDates(req, status, on);
      if (status === 'reminded') req.followUps.push({ on: on, note: note || 'Reminder sent' });
      req.history.push({ on: on, status: status, note: note || 'Status changed' });
      save();
    });
  };

  /** Record that the student sent a message. kind: 'ask' | other. */
  S.logSent = function (id, kind) {
    return S.undoable(function () {
      const req = S.findRequest(id);
      const on = S.today();
      if (kind === 'ask') {
        applyStatusDates(req, 'asked', on);
        req.askedOn = on;
        req.history.push({ on: on, status: 'asked', note: 'Request email sent' });
      } else if (kind === 'thanks') {
        req.history.push({ on: on, status: req.status, note: 'Thank-you note sent' });
      } else {
        req.followUps.push({ on: on, note: kind === 'agreed_reminder' ? 'Reminder about materials and deadline' : 'Follow-up sent' });
        if (req.status === 'asked') req.status = 'reminded';
        req.snoozedUntil = ''; req.dismissedStatus = '';
        req.history.push({ on: on, status: req.status, note: 'Follow-up sent' });
      }
      save();
    });
  };

  S.snooze = function (id, days) {
    return S.undoable(function () {
      S.findRequest(id).snoozedUntil = U.addDays(S.today(), days);
      save();
    });
  };
  S.unsnooze = function (id) {
    return S.undoable(function () {
      const r = S.findRequest(id);
      r.snoozedUntil = ''; r.dismissedStatus = '';
      save();
    });
  };
  S.dismiss = function (id) {
    return S.undoable(function () {
      const r = S.findRequest(id);
      r.dismissedStatus = r.status;
      save();
    });
  };

  /* ---------- Settings / profile ---------- */
  S.updateSettings = function (patch) { Object.assign(state.settings, patch); save(); };
  S.updateProfile = function (patch) { Object.assign(state.profile, patch); state.meta.sample = state.meta.sample; save(); };

  /* ---------- Whole-data operations ---------- */
  S.loadSample = function () {
    return S.undoable(function () {
      const keepSettings = state.settings;
      state = S.sampleData();
      state.settings = Object.assign(state.settings, { reminderMode: keepSettings.reminderMode, browserNotify: keepSettings.browserNotify, testDate: keepSettings.testDate });
      save();
    });
  };
  S.clearAll = function () {
    return S.undoable(function () {
      const keepSettings = state.settings;
      state = blank();
      state.settings = keepSettings;
      save();
    });
  };
  S.clearSampleFlag = function () { state.meta.sample = false; save(); };

  S.exportJSON = function () {
    const out = U.deepCopy(state);
    out.exportedAt = new Date().toISOString();
    return JSON.stringify(out, null, 2);
  };

  /** Checks imported data and returns {ok, state} or {ok:false, error}. Never trusts the file. */
  S.validateImport = function (obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: 'This file is not a Letterly export.' };
    if (obj.version !== 1) return { ok: false, error: 'This file is from a different version of Letterly (version ' + obj.version + ').' };
    if (!Array.isArray(obj.recommenders) || !Array.isArray(obj.applications) || !Array.isArray(obj.requests)) return { ok: false, error: 'The file is missing the lists of recommenders, applications or requests.' };
    const s = blank();
    const str = function (v) { return typeof v === 'string' ? v : ''; };
    const date = function (v) { return typeof v === 'string' && U.isValidDate(v) ? v : ''; };
    s.meta.sample = !!(obj.meta && obj.meta.sample);
    if (obj.profile) s.profile = { name: str(obj.profile.name), email: str(obj.profile.email) };
    if (obj.settings) {
      const m = obj.settings.reminderMode;
      s.settings.reminderMode = ['off', 'daily', 'urgent', 'weekly'].includes(m) ? m : 'daily';
      s.settings.browserNotify = !!obj.settings.browserNotify;
      s.settings.lastNudgeDay = date(obj.settings.lastNudgeDay);
      s.settings.testDate = date(obj.settings.testDate);
    }
    const recIds = {}, appIds = {};
    for (let i = 0; i < obj.recommenders.length; i++) {
      const r = obj.recommenders[i];
      if (!r || !str(r.id) || !str(r.name).trim()) return { ok: false, error: 'Recommender ' + (i + 1) + ' has no id or name.' };
      recIds[r.id] = true;
      s.recommenders.push({ id: r.id, name: str(r.name), title: str(r.title), salutation: str(r.salutation), email: str(r.email), relationship: str(r.relationship), courses: str(r.courses), notes: str(r.notes) });
    }
    for (let i = 0; i < obj.applications.length; i++) {
      const a = obj.applications[i];
      if (!a || !str(a.id) || !str(a.university).trim() || !date(a.deadline)) return { ok: false, error: 'Application ' + (i + 1) + ' needs an id, a university and a valid deadline (YYYY-MM-DD).' };
      appIds[a.id] = true;
      const ln = Number(a.lettersNeeded);
      s.applications.push({ id: a.id, university: str(a.university), program: str(a.program), degree: str(a.degree), deadline: a.deadline, lettersNeeded: Number.isInteger(ln) && ln >= 1 && ln <= 10 ? ln : 3, portalUrl: str(a.portalUrl), notes: str(a.notes) });
    }
    for (let i = 0; i < obj.requests.length; i++) {
      const q = obj.requests[i];
      if (!q || !str(q.id) || !recIds[q.recommenderId] || !appIds[q.applicationId] || !S.STATUSES.includes(q.status)) return { ok: false, error: 'Letter request ' + (i + 1) + ' is missing a recommender, a program or a valid status.' };
      s.requests.push({
        id: q.id, recommenderId: q.recommenderId, applicationId: q.applicationId, status: q.status,
        askedOn: date(q.askedOn), repliedOn: date(q.repliedOn), agreedOn: date(q.agreedOn), submittedOn: date(q.submittedOn),
        followUps: (Array.isArray(q.followUps) ? q.followUps : []).filter(function (f) { return f && date(f.on); }).map(function (f) { return { on: f.on, note: str(f.note) }; }),
        snoozedUntil: date(q.snoozedUntil), dismissedStatus: S.STATUSES.includes(q.dismissedStatus) ? q.dismissedStatus : '',
        notes: str(q.notes), createdOn: date(q.createdOn),
        history: (Array.isArray(q.history) ? q.history : []).filter(function (h) { return h && date(h.on) && S.STATUSES.includes(h.status); }).map(function (h) { return { on: h.on, status: h.status, note: str(h.note) }; })
      });
    }
    return { ok: true, state: s };
  };

  S.importJSON = function (text) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'This file is not valid JSON. Choose a file that was exported from Letterly.' }; }
    const check = S.validateImport(obj);
    if (!check.ok) return check;
    const undo = S.undoable(function () { state = check.state; save(); });
    return { ok: true, undo: undo, counts: { recommenders: state.recommenders.length, applications: state.applications.length, requests: state.requests.length } };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
