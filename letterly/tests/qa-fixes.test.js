// Regression tests for QA-02 (declined request with a replacement) and QA-04 (backup wording).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/util.js';
import { evaluate, rankAll, nudges, replacementFor } from '../src/lib/engine.js';

const T = '2026-06-10';
const d = (n) => addDays(T, n);
const herrera = { id: 'rh', name: 'Luis Herrera', title: 'Mr.', email: 'l@example.com' };
const khan = { id: 'rk', name: 'Sana Khan', title: 'Dr.', email: 's@example.edu' };
const okafor = { id: 'ro', name: 'Ada Okafor', title: 'Prof.', email: 'a@example.edu' };
const delft = { id: 'a1', university: 'TU Delft', program: 'MSc Interaction Design', deadline: d(19), lettersNeeded: 2 };
const declined = { id: 'q1', recommenderId: 'rh', applicationId: 'a1', status: 'declined', askedOn: d(-6), repliedOn: d(-1), createdOn: d(-21), followUps: [], history: [{ on: d(-1), status: 'declined', note: '' }] };
const coWriter = { id: 'q2', recommenderId: 'rk', applicationId: 'a1', status: 'not_asked', askedOn: '', createdOn: d(-21), followUps: [], history: [] };
const replacement = { id: 'q3', recommenderId: 'ro', applicationId: 'a1', status: 'asked', askedOn: T, createdOn: T, followUps: [], history: [] };

const data = (requests) => ({ recommenders: [herrera, khan, okafor], applications: [delft], requests });
const find = (ranked, id) => ranked.find((i) => i.req.id === id);

describe('QA-02: declined request with a replacement', () => {
  test('without a replacement it still needs you', () => {
    const i = find(rankAll(data([declined, coWriter]), T), 'q1');
    assert.equal(i.action.type, 'replace');
    assert.equal(i.needsYou, true);
  });
  test('a co-writer who was already on the list is not a replacement', () => {
    assert.equal(replacementFor(declined, [declined, coWriter], [herrera, khan], delft), null);
  });
  test('a request added after the decline resolves it', () => {
    const ranked = rankAll(data([declined, coWriter, replacement]), T);
    const i = find(ranked, 'q1');
    assert.equal(i.needsYou, false);
    assert.equal(i.action.due, false);
    assert.equal(i.level.key, 'low');
    assert.match(i.reason, /You've asked Prof\. Okafor instead/);
    assert.ok(!nudges(ranked).some((x) => x.req.id === 'q1'));
  });
  test('enough active requests for the program also resolves it', () => {
    const old = { ...replacement, createdOn: d(-30) };
    const r = replacementFor(declined, [declined, coWriter, old], [herrera, khan, okafor], delft);
    assert.equal(r.req.id, 'q3');
  });
  test('a declined "replacement" does not count', () => {
    const alsoNo = { ...replacement, status: 'declined' };
    assert.equal(find(rankAll(data([declined, alsoNo]), T), 'q1').needsYou, true);
  });
  test('evaluate keeps working without the option', () => {
    const i = evaluate(declined, { today: T, rec: herrera, app: delft });
    assert.equal(i.action.type, 'replace');
  });
});

describe('QA-04: backup reason counts from the first ask', () => {
  test('names the days since asking and the follow-up date', () => {
    const r = { id: 'q9', recommenderId: 'rk', applicationId: 'a1', status: 'reminded', askedOn: d(-17), followUps: [{ on: d(-8) }], history: [] };
    const i = evaluate(r, { today: T, rec: khan, app: { ...delft, deadline: d(30) } });
    assert.equal(i.action.type, 'backup');
    assert.match(i.reason, /hasn't replied in 17 days, even after your follow-up on /);
  });
});

// CR-10: ranking of the seed data (scripts/seed.mjs), so the usability-test answer key can't drift.
describe('CR-10: a sooner deadline with no yes ranks first', () => {
  const tan = { id: 'rt', name: 'Mei Lin Tan', title: 'Dr.', email: 't@example.edu' };
  const herr = { id: 'rh', name: 'Tomás Herrera', title: 'Mr.', email: 'h@example.com' };
  const apps = [
    { id: 'tor', university: 'University of Toronto', program: 'MSc Computer Science', deadline: d(12), lettersNeeded: 3, portalUrl: '' },
    { id: 'edi', university: 'University of Edinburgh', program: 'MSc Design Informatics', deadline: d(6), lettersNeeded: 2, portalUrl: '' },
    { id: 'del', university: 'TU Delft', program: 'MSc Interaction Design', deadline: d(19), lettersNeeded: 2, portalUrl: '' },
    { id: 'eth', university: 'ETH Zürich', program: 'PhD Computer Science', deadline: d(41), lettersNeeded: 3, portalUrl: '' },
  ];
  const q = (id, recommenderId, applicationId, status, extra = {}) => ({ id, recommenderId, applicationId, status, askedOn: '', repliedOn: '', agreedOn: '', submittedOn: '', followUps: [], history: [], createdOn: d(-21), ...extra });
  const seed = {
    recommenders: [khan, { ...okafor, name: 'Daniel Okafor' }, tan, herr],
    applications: apps,
    requests: [
      q('khanTor', 'rk', 'tor', 'asked', { askedOn: d(-9) }),
      q('okaTor', 'ro', 'tor', 'agreed', { askedOn: d(-14), repliedOn: d(-12), agreedOn: d(-12) }),
      q('tanTor', 'rt', 'tor', 'reminded', { askedOn: d(-10), followUps: [{ on: d(-2), note: '' }] }),
      q('okaEdi', 'ro', 'edi', 'asked', { askedOn: d(-5) }),
      q('tanEdi', 'rt', 'edi', 'submitted', { askedOn: d(-20), repliedOn: d(-18), agreedOn: d(-18), submittedOn: d(-1) }),
      q('khanDel', 'rk', 'del', 'not_asked'),
      q('herrDel', 'rh', 'del', 'declined', { askedOn: d(-6), repliedOn: d(-1) }),
      q('khanEth', 'rk', 'eth', 'not_asked'),
    ],
  };
  test('seed: Okafor/Edinburgh (6 days, no yes) is Urgent and ranks above Khan/Toronto (12 days)', () => {
    const ranked = rankAll(seed, T);
    const ids = ranked.map((i) => i.req.id);
    const edi = find(ranked, 'okaEdi');
    const tor = find(ranked, 'khanTor');
    assert.equal(edi.level.key, 'urgent');
    assert.equal(tor.level.key, 'urgent');
    assert.ok(ids.indexOf('okaEdi') < ids.indexOf('khanTor'), ids.join(','));
    assert.equal(tor.reason, "Dr. Khan hasn't replied in 9 days and your deadline is in 12.");
  });
  test('same situation, sooner deadline never ranks lower (asked, 1–41 days left)', () => {
    for (let n = 1; n < 41; n++) {
      const a = { id: 'x1', university: 'U', program: 'P', deadline: d(n) };
      const b = { id: 'x2', university: 'U', program: 'P', deadline: d(n + 1) };
      const ranked = rankAll({ recommenders: [khan], applications: [a, b], requests: [q('near', 'rk', 'x1', 'asked', { askedOn: d(-9) }), q('far', 'rk', 'x2', 'asked', { askedOn: d(-9) })] }, T);
      assert.equal(ranked[0].req.id, 'near', `n=${n}`);
      assert.ok(find(ranked, 'near').score >= find(ranked, 'far').score, `n=${n}`);
    }
  });
  test('a week or less left with no yes is Urgent even if you wrote today', () => {
    for (let n = 0; n <= 7; n++) {
      const i = evaluate(q('w', 'rk', 'x', 'asked', { askedOn: T }), { today: T, rec: khan, app: { id: 'x', university: 'U', program: 'P', deadline: d(n) } });
      assert.equal(i.level.key, 'urgent', `n=${n}`);
    }
  });
  test('inside one level, the sooner deadline comes first even with fewer points', () => {
    // Khan/Toronto scores exactly 70 (the Urgent boundary) and still sorts after the sooner Urgent letter.
    const ranked = rankAll(seed, T).filter((i) => i.level.key === 'urgent');
    for (let k = 1; k < ranked.length; k++) assert.ok(ranked[k - 1].daysLeft <= ranked[k].daysLeft);
  });
});

// CR-11: the outcome draft has no placeholder to forget.
describe('CR-11: outcome email is complete', () => {
  test('no brackets in the outcome draft', async () => {
    const { buildEmail } = await import('../src/lib/emails.js');
    const e = buildEmail({ kind: 'outcome', rec: khan, app: delft, req: { status: 'submitted' } });
    assert.match(e.body, /heard back about my application/);
    assert.ok(!/[[\]]/.test(e.body + e.subject), e.body);
  });
});
