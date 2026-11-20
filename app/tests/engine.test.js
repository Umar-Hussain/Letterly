/* Letterly - logic tests. Run with:  node tests/engine.test.js
   Needs only Node 16+, no packages. Tests the rules that decide what the student is told. */
const assert = require('assert');
const path = require('path');
['util', 'engine', 'store', 'emails'].forEach(function (f) { require(path.join('..', 'js', f + '.js')); });
const LL = globalThis.LL, U = LL.util, E = LL.engine, S = LL.store;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; }
}

const T = '2026-06-10';
const d = function (n) { return U.addDays(T, n); };
const rec = { id: 'r1', name: 'Maya Hassan', title: 'Dr.', email: 'm@example.edu', courses: 'HCI; Data Structures' };
function app(deadlineOffset) { return { id: 'a1', university: 'Uni', program: 'MS CS', deadline: d(deadlineOffset), lettersNeeded: 3 }; }
function req(over) { return Object.assign({ id: 'q1', recommenderId: 'r1', applicationId: 'a1', status: 'asked', askedOn: d(-9), followUps: [], history: [] }, over); }
function ev(r, a, resp) { return E.evaluate(r, { today: T, rec: rec, app: a, resp: resp || { level: 'unknown' } }); }

console.log('Follow-up engine');
test('asked 9 days ago, deadline in 12 days: follow up today', function () {
  const i = ev(req(), app(12));
  assert.strictEqual(i.action.type, 'follow_up');
  assert.ok(i.action.due);
  assert.ok(/has not replied in 9 days and the deadline is in 12 days: follow up today/.test(i.reason), i.reason);
});
test('never nudges again within 3 days of the last message', function () {
  const i = ev(req({ status: 'reminded', followUps: [{ on: d(-2), note: '' }] }), app(12));
  assert.strictEqual(i.action.type, 'wait');
  assert.ok(!i.action.due);
  assert.ok(/pushy/.test(i.reason));
});
test('2 days before the deadline the cooldown shrinks to 1 day', function () {
  const i = ev(req({ askedOn: d(-2) }), app(2));
  assert.ok(i.action.due, i.reason);
});
test('3 follow-ups already: suggests a backup recommender', function () {
  const f = [{ on: d(-20) }, { on: d(-15) }, { on: d(-9) }];
  const i = ev(req({ status: 'reminded', followUps: f }), app(10));
  assert.strictEqual(i.action.type, 'backup');
});
test('not asked, far deadline: no action yet, tells when to ask', function () {
  const i = ev(req({ status: 'not_asked', askedOn: '' }), app(40));
  assert.ok(!i.action.due);
  assert.ok(i.action.label.indexOf('Ask by') === 0);
});
test('not asked, deadline in 10 days: ask today', function () {
  const i = ev(req({ status: 'not_asked', askedOn: '' }), app(10));
  assert.strictEqual(i.action.label, 'Ask today');
  assert.ok(i.action.due);
});
test('agreed with a close deadline: gentle reminder about materials', function () {
  const i = ev(req({ status: 'agreed', askedOn: d(-14), followUps: [] }), app(8));
  assert.strictEqual(i.action.type, 'remind_materials');
});
test('agreed with a far deadline: no action needed', function () {
  const i = ev(req({ status: 'agreed', askedOn: d(-3) }), app(40));
  assert.ok(!i.action.due);
});
test('submitted letters are done and not ranked', function () {
  const i = ev(req({ status: 'submitted', submittedOn: d(-1) }), app(5));
  assert.strictEqual(i.level.key, 'done');
  assert.strictEqual(i.score, 0);
});
test('declined: asks for another recommender', function () {
  const i = ev(req({ status: 'declined' }), app(15));
  assert.strictEqual(i.action.type, 'replace');
});
test('deadline passed and not submitted: contact the program, urgent', function () {
  const i = ev(req(), app(-3));
  assert.strictEqual(i.action.type, 'contact_program');
  assert.strictEqual(i.level.key, 'urgent');
});
test('score is always between 0 and 100', function () {
  [-30, -1, 0, 1, 5, 12, 30, 90].forEach(function (n) {
    ['not_asked', 'asked', 'reminded', 'agreed', 'declined', 'submitted'].forEach(function (s) {
      const i = ev(req({ status: s, askedOn: s === 'not_asked' ? '' : d(-20) }), app(n), { level: 'slow' });
      assert.ok(i.score >= 0 && i.score <= 100, s + ' ' + n + ' -> ' + i.score);
    });
  });
});
test('every score point is explained by a factor', function () {
  const i = ev(req(), app(12), { level: 'slow' });
  assert.strictEqual(i.factors.reduce(function (a, f) { return a + f.pts; }, 0), i.score);
});
test('closer deadline ranks higher than far deadline (same situation)', function () {
  assert.ok(ev(req(), app(5)).score > ev(req(), app(30)).score);
});

console.log('Ranking, snooze, responsiveness');
test('snoozed and dismissed letters sort below active ones; done last', function () {
  const st = { recommenders: [rec], applications: [app(12), Object.assign(app(6), { id: 'a2' })], requests: [] };
  st.requests = [
    req({ id: 'A' }),
    req({ id: 'B', applicationId: 'a2', snoozedUntil: d(3) }),
    req({ id: 'C', status: 'submitted', submittedOn: d(-1) })
  ];
  const ranked = E.rankAll(st, T);
  assert.deepStrictEqual(ranked.map(function (i) { return i.req.id; }), ['A', 'B', 'C']);
  assert.ok(ranked[1].snoozed);
});
test('snooze expires by itself', function () {
  const st = { recommenders: [rec], applications: [app(12)], requests: [req({ snoozedUntil: d(-1) })] };
  assert.ok(!E.rankAll(st, T)[0].snoozed);
});
test('responsiveness: quick, average and slow repliers', function () {
  const mk = function (days) { return { recommenderId: 'r1', askedOn: d(-30), repliedOn: d(-30 + days), status: 'agreed' }; };
  assert.strictEqual(E.responsiveness({ requests: [mk(1), mk(2)] }, 'r1', T).level, 'fast');
  assert.strictEqual(E.responsiveness({ requests: [mk(5)] }, 'r1', T).level, 'average');
  assert.strictEqual(E.responsiveness({ requests: [mk(12)] }, 'r1', T).level, 'slow');
  assert.strictEqual(E.responsiveness({ requests: [] }, 'r1', T).level, 'unknown');
});
test('a long silent wait counts as a slow sample', function () {
  const r = E.responsiveness({ requests: [{ recommenderId: 'r1', askedOn: d(-12), status: 'asked' }] }, 'r1', T);
  assert.strictEqual(r.level, 'slow');
});
test('nudges() lists only due, un-snoozed, un-dismissed items', function () {
  const st = { recommenders: [rec], applications: [app(12)], requests: [req({ id: 'A' }), req({ id: 'B', dismissedStatus: 'asked' })] };
  assert.deepStrictEqual(E.nudges(E.rankAll(st, T)).map(function (i) { return i.req.id; }), ['A']);
});

console.log('Store, validation, import/export');
test('dismissal and snooze are cleared when status changes', function () {
  S.init();
  const s = S.get();
  const r = s.requests.find(function (x) { return x.status === 'asked'; });
  S.dismiss(r.id); S.snooze(r.id, 3);
  assert.ok(r.dismissedStatus && r.snoozedUntil);
  S.setStatus(r.id, 'reminded');
  assert.strictEqual(r.dismissedStatus, ''); assert.strictEqual(r.snoozedUntil, '');
});
test('logging a follow-up moves asked to reminded and records the date', function () {
  S.init();
  const r = S.get().requests.find(function (x) { return x.status === 'asked'; });
  S.logSent(r.id, 'check_in');
  assert.strictEqual(r.status, 'reminded');
  assert.strictEqual(r.followUps[r.followUps.length - 1].on, S.today());
});
test('undo restores the previous state', function () {
  S.init();
  const n = S.get().requests.length;
  const undo = S.deleteRequest(S.get().requests[0].id);
  assert.strictEqual(S.get().requests.length, n - 1);
  undo();
  assert.strictEqual(S.get().requests.length, n);
});
test('request validation: impossible, future and missing dates', function () {
  S.init();
  const base = { recommenderId: 'rec_hassan', applicationId: 'app_east', status: 'asked', askedOn: '' };
  assert.ok(S.validateRequest(base).askedOn);
  assert.ok(S.validateRequest(Object.assign({}, base, { askedOn: '2026-02-31' })).askedOn);
  assert.ok(S.validateRequest(Object.assign({}, base, { askedOn: '2999-01-01' })).askedOn);
  assert.ok(S.validateRequest(Object.assign({}, base, { status: 'not_asked' })).askedOn === undefined);
});
test('duplicate recommender + program is rejected', function () {
  S.init();
  const q = S.get().requests[0];
  const e = S.validateRequest({ recommenderId: q.recommenderId, applicationId: q.applicationId, status: 'not_asked' }, null);
  assert.ok(e.recommenderId);
  assert.ok(!S.validateRequest({ recommenderId: q.recommenderId, applicationId: q.applicationId, status: 'not_asked' }, q.id).recommenderId);
});
test('recommender and application validation messages', function () {
  assert.ok(S.validateRecommender({ name: '', email: '' }).name);
  assert.ok(S.validateRecommender({ name: 'A', email: 'nope' }).email);
  assert.ok(S.validateApplication({ university: 'U', program: 'P', deadline: '15/12/2026' }).deadline);
  assert.deepStrictEqual(S.validateApplication({ university: 'U', program: 'P', deadline: '2026-12-15', lettersNeeded: '3' }), {});
});
test('export then import gives the same data', function () {
  S.init();
  const before = JSON.stringify(S.get().requests);
  const res = S.validateImport(JSON.parse(S.exportJSON()));
  assert.ok(res.ok, res.error);
  assert.strictEqual(JSON.stringify(res.state.requests), before);
});
test('import rejects broken or hostile files', function () {
  assert.ok(!S.validateImport(null).ok);
  assert.ok(!S.validateImport({ version: 2 }).ok);
  assert.ok(!S.validateImport({ version: 1, recommenders: [], applications: [], requests: [{ id: 'x', recommenderId: 'nope', applicationId: 'nope', status: 'asked' }] }).ok);
  assert.ok(!S.importJSON('not json').ok);
  const bad = JSON.parse(S.exportJSON()); bad.requests[0].status = 'hacked';
  assert.ok(!S.validateImport(bad).ok);
});

console.log('Email drafts');
test('drafts are polite, signed and mention the deadline', function () {
  const a = app(12);
  ['ask', 'check_in', 'second', 'materials', 'thanks'].forEach(function (k) {
    ['warm', 'formal'].forEach(function (tone) {
      const m = LL.emails.build({ kind: k, tone: tone, student: { name: 'Alex' }, rec: rec, app: a, req: req(), mentionDeadline: true, offerMaterials: true, easyOut: true });
      assert.ok(/^Dear Dr\. Hassan,/.test(m.body), k + ' greeting');
      assert.ok(/Alex$/.test(m.body), k + ' signature');
      assert.ok(m.subject.length > 5, k + ' subject');
      assert.ok(!/urgent|immediately|asap|you must|need a reply/i.test(m.body), k + ' pressure words');
    });
  });
  assert.ok(/22 Jun 2026/.test(LL.emails.build({ kind: 'check_in', tone: 'warm', student: { name: 'A' }, rec: rec, app: a, req: req(), mentionDeadline: true }).body));
});
test('options can be switched off', function () {
  const m = LL.emails.build({ kind: 'check_in', tone: 'warm', student: { name: 'A' }, rec: rec, app: app(12), req: req(), mentionDeadline: false, offerMaterials: false, easyOut: false });
  assert.ok(!/deadline/i.test(m.body) && !/resend/.test(m.body) && !/understand/.test(m.body));
});
test('missing student name shows a visible placeholder', function () {
  const m = LL.emails.build({ kind: 'ask', tone: 'warm', student: { name: '' }, rec: rec, app: app(12), req: req() });
  assert.ok(/\[Your name\]$/.test(m.body));
});

console.log('\n' + passed + ' tests passed' + (process.exitCode ? ', some FAILED' : '.'));
