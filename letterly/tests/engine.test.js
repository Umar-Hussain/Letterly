// Logic tests for the follow-up engine and email drafts.   Run: npm test
// Thresholds come from docs/research-findings.md ("Implications for the follow-up logic").
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/util.js';
import {
  evaluate, rankAll, nudges, responsiveness, lastContact, businessFloor, nudgeDate, deadlineWindow, portalReminds,
  NEED, COOLDOWN, SILENCE, MAX_FOLLOWUPS, LEAD, NUDGE, REMIND, AFTER_DEADLINE, LEVELS, DONE, STATUS, STATUS_ORDER, STEPS, RULES,
} from '../src/lib/engine.js';
import { buildEmail, KINDS, TONES, defaultKind, mailto } from '../src/lib/emails.js';

const T = '2026-06-10'; // a Wednesday
const d = (n, base = T) => addDays(base, n);
const rec = { id: 'r1', name: 'Sana Khan', title: 'Dr.', email: 'sana@example.edu', courses: 'HCI; Algorithms' };
const app = (n, extra = {}) => ({ id: 'a1', university: 'University of Toronto', program: 'MSc Computer Science', deadline: d(n), lettersNeeded: 3, ...extra });
const req = (o = {}) => ({ id: 'q1', recommenderId: 'r1', applicationId: 'a1', status: 'asked', askedOn: d(-9), followUps: [], history: [], ...o });
const ev = (r, a, level = 'unknown', today = T, prefs) => evaluate(r, { today, rec, app: a, resp: { level, label: '' }, prefs });
const agreed = (o = {}) => req({ status: 'agreed', askedOn: d(-30), agreedOn: d(-28), repliedOn: d(-28), ...o });

describe('constants follow the research', () => {
  test('lead time 42 / 28 / 14', () => {
    assert.equal(LEAD.ideal, 42);
    assert.equal(LEAD.tight, 28);
    assert.equal(LEAD.critical, 14);
  });
  test('nudge after 7 days, 2 business-day floor, 1 nudge, cap at 14-day mark', () => {
    assert.equal(NUDGE.after, 7);
    assert.equal(NUDGE.minBusinessDays, 2);
    assert.equal(NUDGE.max, 1);
    assert.equal(NUDGE.capBefore, 14);
    assert.deepEqual(Object.values(SILENCE), [7, 7, 7, 7]);
  });
  test('reminders: T-7 main, T-2 final, max 2; cooldown 48 h; after deadline +1', () => {
    assert.equal(REMIND.main, 7);
    assert.equal(REMIND.final, 2);
    assert.equal(REMIND.max, 2);
    assert.equal(MAX_FOLLOWUPS, 2);
    assert.equal(COOLDOWN, 2);
    assert.equal(AFTER_DEADLINE, 1);
  });
  test('backward-compatible exports still exist', () => {
    for (const k of ['not_asked', 'asked', 'reminded', 'agreed']) assert.equal(typeof NEED[k], 'number');
    assert.equal(STATUS_ORDER.length, 6);
    assert.deepEqual(STEPS, ['not_asked', 'asked', 'reminded', 'agreed', 'submitted']);
    assert.ok(STATUS.declined.label);
    assert.equal(LEVELS[0].key, 'urgent');
    assert.equal(DONE.key, 'done');
    assert.ok(RULES.length >= 5 && RULES.every((r) => r.text && r.ref));
  });
});

describe('helpers', () => {
  test('businessFloor: Mon→Wed, Thu→Mon, Fri/Sat/Sun→Tue', () => {
    assert.equal(businessFloor('2026-06-08'), '2026-06-10'); // Mon → Wed
    assert.equal(businessFloor('2026-06-11'), '2026-06-15'); // Thu → Mon
    assert.equal(businessFloor('2026-06-12'), '2026-06-16'); // Fri → Tue
    assert.equal(businessFloor('2026-06-13'), '2026-06-16'); // Sat → Tue
    assert.equal(businessFloor('2026-06-14'), '2026-06-16'); // Sun → Tue
  });
  test('nudgeDate: +7 normally, pulled in to the 14-day mark, never under the floor', () => {
    assert.equal(nudgeDate(d(0), d(60)), d(7));
    assert.equal(nudgeDate(d(0), d(18)), d(4)); // 14-day mark
    assert.equal(nudgeDate(d(0), d(10)), d(2)); // floor (Wed → Fri)
    assert.equal(nudgeDate(d(0), null), d(7)); // no deadline
  });
  test('deadlineWindow boundaries', () => {
    assert.equal(deadlineWindow(43), 'early');
    assert.equal(deadlineWindow(42), 'ideal');
    assert.equal(deadlineWindow(28), 'ideal');
    assert.equal(deadlineWindow(27), 'tight');
    assert.equal(deadlineWindow(14), 'tight');
    assert.equal(deadlineWindow(13), 'critical');
    assert.equal(deadlineWindow(0), 'critical');
    assert.equal(deadlineWindow(-1), 'past');
    assert.equal(deadlineWindow(5, false), 'none');
  });
  test('lastContact ignores invalid dates and picks the newest message', () => {
    assert.equal(lastContact({ askedOn: d(-9), followUps: [{ on: d(-3) }, { on: 'nope' }, { on: d(-5) }] }), d(-3));
    assert.equal(lastContact({ askedOn: '', followUps: [] }), null);
    assert.equal(lastContact({ askedOn: '2026-02-31' }), null);
  });
  test('portalReminds: Interfolio link or explicit flag', () => {
    assert.equal(portalReminds({ portalUrl: 'https://dossier.interfolio.com/x' }), true);
    assert.equal(portalReminds({ portalUrl: 'https://apply.example.edu' }), false);
    assert.equal(portalReminds({ portalUrl: 'https://apply.example.edu', portalReminders: true }), true);
    assert.equal(portalReminds(undefined), false);
  });
});

describe('asked, no reply yet', () => {
  test('the brief example: 9 quiet days, deadline in 12 → follow up today', () => {
    const i = ev(req(), app(12));
    assert.equal(i.action.type, 'follow_up');
    assert.equal(i.action.kind, 'check_in');
    assert.equal(i.reason, "Dr. Khan hasn't replied in 9 days and your deadline is in 12.");
    assert.equal(i.needsYou, true);
  });
  test('far deadline: wait the full 7 days', () => {
    const six = ev(req({ askedOn: d(-6) }), app(60));
    assert.equal(six.action.type, 'wait');
    assert.equal(six.nextCheck, d(1));
    assert.equal(six.needsYou, false);
    assert.equal(ev(req({ askedOn: d(-7) }), app(60)).action.type, 'follow_up');
  });
  test('near deadline: the nudge moves up to the 14-day mark', () => {
    const i = ev(req({ askedOn: d(-6) }), app(13)); // Thu ask, cap = yesterday, floor = Mon
    assert.equal(i.action.type, 'follow_up');
    assert.equal(i.reason, "Dr. Khan hasn't replied in 6 days and your deadline is in 13.");
  });
  test('never sooner than 2 business days, even in a crunch', () => {
    const tue = ev(req({ askedOn: d(-1) }), app(5));
    assert.equal(tue.action.type, 'wait');
    assert.equal(tue.nextCheck, d(1));
    assert.equal(ev(req({ askedOn: d(-2) }), app(5)).action.type, 'follow_up'); // Mon → Wed
    for (let dl = 0; dl < 40; dl++) {
      for (const since of [0, 1]) assert.equal(ev(req({ askedOn: d(-since) }), app(dl)).action.due, false, `dl ${dl} since ${since}`);
    }
  });
  test('a Friday or weekend ask counts from Tuesday', () => {
    const mon = '2026-06-08';
    const fri = '2026-06-05';
    const i = ev(req({ askedOn: fri }), app(12, { deadline: addDays(mon, 12) }), 'unknown', mon);
    assert.equal(i.action.type, 'wait');
    assert.equal(i.nextCheck, '2026-06-09');
    assert.match(i.reason, /weekend/);
    assert.equal(ev(req({ askedOn: fri }), app(12, { deadline: addDays(mon, 12) }), 'unknown', '2026-06-09').action.type, 'follow_up');
  });
  test('after 1 unanswered follow-up: office hours or a backup, not another email', () => {
    const waiting = ev(req({ status: 'reminded', followUps: [{ on: d(-3) }] }), app(30));
    assert.equal(waiting.action.type, 'wait');
    assert.match(waiting.reason, /office hours/);
    const i = ev(req({ status: 'reminded', followUps: [{ on: d(-8) }] }), app(30));
    assert.equal(i.action.type, 'backup');
    assert.match(i.reason, /office hours/);
    assert.ok(i.factors.some((f) => f.label === 'Already followed up'));
  });
  test('slow repliers rank higher but are not nudged sooner', () => {
    const slow = ev(req({ askedOn: d(-6) }), app(60), 'slow');
    const fast = ev(req({ askedOn: d(-6) }), app(60), 'fast');
    assert.equal(slow.action.type, 'wait');
    assert.equal(fast.action.type, 'wait');
    assert.ok(slow.score > fast.score);
  });
  test('missing asked date: no timing guess', () => {
    const i = ev(req({ askedOn: '' }), app(20));
    assert.equal(i.action.type, 'wait');
    assert.equal(i.action.due, false);
    assert.equal(i.nextCheck, null);
  });
});

describe('not asked yet', () => {
  const na = (n) => ev(req({ status: 'not_asked', askedOn: '' }), app(n));
  test('more than 6 weeks out: relaxed, ask by T-42', () => {
    const i = na(60);
    assert.equal(i.action.type, 'ask');
    assert.equal(i.action.due, false);
    assert.equal(i.nextCheck, d(18));
    assert.match(i.reason, /^No rush\. Ask Dr\. Khan by /);
  });
  test('4–6 weeks: ask this week', () => {
    for (const n of [42, 35, 28]) assert.equal(na(n).action.label, 'Ask this week', `n=${n}`);
    assert.equal(na(42).action.due, true);
  });
  test('under 4 weeks: ask today, short notice', () => {
    const i = na(20);
    assert.equal(i.action.label, 'Ask today');
    assert.equal(i.reason, 'Your deadline is in 20, which is short notice. Ask Dr. Khan today and mention the date.');
  });
  test('under 2 weeks: ask today and line up a second person', () => {
    const i = na(10);
    assert.equal(i.action.label, 'Ask today');
    assert.match(i.reason, /second person/);
    assert.equal(i.level.key, 'urgent');
  });
  test('tighter lead time scores higher', () => {
    assert.ok(na(10).score > na(20).score && na(20).score > na(35).score && na(35).score > na(60).score);
  });
});

