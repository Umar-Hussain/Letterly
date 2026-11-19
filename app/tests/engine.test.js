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
