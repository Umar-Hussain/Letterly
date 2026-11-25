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
