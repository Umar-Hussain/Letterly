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
