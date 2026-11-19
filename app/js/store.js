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
