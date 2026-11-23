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

describe('agreed: reminders before the deadline', () => {
  test('far out: wait until T-7', () => {
    const i = ev(agreed(), app(20));
    assert.equal(i.action.type, 'wait');
    assert.equal(i.nextCheck, d(13));
    assert.equal(i.reason, 'Dr. Khan said yes. One friendly reminder around Tue 23 Jun is plenty.');
  });
  test('T-8 waits, T-7 sends the main reminder', () => {
    assert.equal(ev(agreed(), app(8)).action.due, false);
    const i = ev(agreed(), app(7));
    assert.equal(i.action.type, 'remind_materials');
    assert.equal(i.action.kind, 'materials');
    assert.equal(i.needsYou, true);
  });
  test('after the main reminder, the next check is T-2', () => {
    const i = ev(agreed({ followUps: [{ on: d(-1) }] }), app(5));
    assert.equal(i.action.type, 'wait');
    assert.equal(i.nextCheck, d(3));
  });
  test('T-2: a short last reminder if not submitted', () => {
    const i = ev(agreed({ followUps: [{ on: d(-4) }] }), app(2));
    assert.equal(i.action.type, 'remind_materials');
    assert.equal(i.action.kind, 'final');
    assert.equal(i.action.label, 'Send a short last reminder');
  });
  test('never more than 2 reminders', () => {
    const i = ev(agreed({ followUps: [{ on: d(-6) }, { on: d(-1) }] }), app(1));
    assert.equal(i.action.due, false);
    assert.equal(i.remindersLeft, 0);
    assert.match(i.reason, /plenty/);
    assert.equal(i.nextCheck, d(2)); // the day after the deadline
  });
  test('strict mode: 1 reminder only', () => {
    const i = ev(agreed({ followUps: [{ on: d(-5) }] }), app(2), 'unknown', T, { strict: true });
    assert.equal(i.action.due, false);
  });
  test('48 h cooldown between messages, 1 day inside the last day', () => {
    const i = ev(agreed({ followUps: [{ on: d(-1) }] }), app(2)); // yesterday was before the final window
    assert.equal(i.action.type, 'wait');
    assert.equal(i.nextCheck, d(1));
    const lastDay = ev(agreed({ askedOn: d(-1), agreedOn: d(-1) }), app(1));
    assert.equal(lastDay.action.type, 'remind_materials');
  });
  test('portal reminders (Interfolio T-7 / T-1): ours avoid those days', () => {
    const portal = { portalUrl: 'https://dossier.interfolio.com/apply' };
    assert.equal(ev(agreed(), app(7, portal)).action.due, false);
    assert.equal(ev(agreed(), app(6, portal)).action.due, true);
    const lastDay = ev(agreed({ askedOn: d(-1), agreedOn: d(-1) }), app(1, portal));
    assert.equal(lastDay.action.due, false); // no 1-day shortcut on the portal's own T-1 day
  });
  test('optional early check-in at T-14 when the lead time was 5+ weeks', () => {
    const r = agreed({ askedOn: d(-30) }); // lead 44 days
    assert.equal(ev(r, app(14)).action.due, false);
    const i = ev(r, app(14), 'unknown', T, { earlyCheckIn: true });
    assert.equal(i.action.label, 'Check in');
    assert.equal(ev(agreed({ askedOn: d(-10), agreedOn: d(-9) }), app(14), 'unknown', T, { earlyCheckIn: true }).action.due, false); // lead 24
  });
  test('follow-ups sent before they said yes do not use up reminders', () => {
    const i = ev(agreed({ agreedOn: d(-5), followUps: [{ on: d(-10) }] }), app(7));
    assert.equal(i.remindersSent, 0);
    assert.equal(i.action.type, 'remind_materials');
  });
  test('deadline today with no reminder: last reminder', () => {
    const i = ev(agreed(), app(0));
    assert.equal(i.action.kind, 'final');
    assert.match(i.reason, /^Your deadline is today and Dr\. Khan's letter isn't marked submitted\./);
  });
});

describe('after the deadline', () => {
  test('agreed: one follow-up the day after', () => {
    const i = ev(agreed(), app(-1));
    assert.equal(i.action.type, 'remind_materials');
    assert.equal(i.action.kind, 'late');
    assert.equal(i.level.key, 'urgent');
  });
  test('agreed: wrote on deadline day → wait 48 h', () => {
    const i = ev(agreed({ followUps: [{ on: d(-1) }] }), app(-1));
    assert.equal(i.action.type, 'wait');
    assert.equal(i.nextCheck, d(1));
  });
  test('agreed: after that follow-up, check with the program', () => {
    assert.equal(ev(agreed({ followUps: [{ on: d(-1) }] }), app(-3)).action.type, 'contact_program');
  });
  test('asked or not asked: check with the program', () => {
    const late = ev(req(), app(-3));
    assert.equal(late.action.type, 'contact_program');
    assert.equal(late.level.key, 'urgent');
    assert.equal(ev(req({ status: 'not_asked', askedOn: '' }), app(-2)).action.type, 'contact_program');
  });
});

describe('done, declined, missing deadline', () => {
  test('submitted: done, thank-you, then outcome', () => {
    const i = ev(req({ status: 'submitted', submittedOn: d(-1) }), app(5));
    assert.equal(i.level.key, 'done');
    assert.equal(i.action.type, 'thanks');
    assert.equal(i.action.kind, 'thanks');
    assert.equal(i.needsYou, false);
    const t = ev(req({ status: 'submitted', submittedOn: d(-3), history: [{ on: d(-1), note: 'Thank-you sent' }] }), app(-2));
    assert.equal(t.action.kind, 'outcome');
    assert.equal(t.level.key, 'done');
  });
  test('declined: thank them, ask someone else', () => {
    const i = ev(req({ status: 'declined' }), app(15));
    assert.equal(i.action.type, 'replace');
    assert.equal(i.action.kind, 'thanks');
    assert.equal(i.reason, "Dr. Khan can't write this one, and your deadline is in 15. Thank them, then ask someone else.");
    assert.equal(ev(req({ status: 'declined' }), app(-2)).action.type, 'replace');
    assert.ok(ev(req({ status: 'declined' }), app(10)).score > ev(req({ status: 'declined' }), app(60)).score);
  });
  test('missing or invalid deadline: no crash, sensible advice', () => {
    for (const a of [{ ...app(0), deadline: '' }, { ...app(0), deadline: '2026-13-40' }, undefined]) {
      const na = ev(req({ status: 'not_asked', askedOn: '' }), a);
      assert.equal(na.noDeadline, true);
      assert.equal(na.daysLeft, 999);
      assert.equal(na.action.due, false);
      const asked = ev(req({ askedOn: d(-8) }), a);
      assert.equal(asked.action.type, 'follow_up');
      assert.equal(asked.reason, "Dr. Khan hasn't replied in 8 days. A short, polite follow-up is fine now.");
      assert.equal(ev(agreed(), a).action.due, false);
      assert.equal(ev(req({ status: 'declined' }), a).action.type, 'replace');
    }
  });
});

describe('snooze and dismiss', () => {
  test('snoozed: hidden until the snooze ends, next check moves to that day', () => {
    const i = ev(req({ snoozedUntil: d(3) }), app(12));
    assert.equal(i.snoozed, true);
    assert.equal(i.needsYou, false);
    assert.equal(i.nextCheck, d(3));
    assert.equal(ev(req({ snoozedUntil: d(0) }), app(12)).snoozed, false); // ends today
    assert.equal(ev(req({ snoozedUntil: 'garbage' }), app(12)).snoozed, false);
  });
  test('dismissed only for the same status', () => {
    assert.equal(ev(req({ dismissedStatus: 'asked' }), app(12)).dismissed, true);
    assert.equal(ev(req({ dismissedStatus: 'not_asked' }), app(12)).dismissed, false);
    assert.equal(ev(req({ status: 'submitted', dismissedStatus: 'submitted' }), app(12)).dismissed, false);
  });
});

describe('score', () => {
  test('stays within 0–100 and every point is a labelled factor', () => {
    for (const n of [-30, -1, 0, 1, 2, 5, 7, 12, 13, 14, 27, 28, 30, 42, 43, 90]) {
      for (const s of STATUS_ORDER) {
        for (const resp of ['slow', 'fast', 'unknown', 'average']) {
          const i = ev(req({ status: s, askedOn: s === 'not_asked' ? '' : d(-20), followUps: [{ on: d(-12) }] }), app(n), resp);
          assert.ok(i.score >= 0 && i.score <= 100);
          assert.ok(typeof i.reason === 'string' && i.reason.length > 10, `${s} ${n}`);
          assert.ok(['ask', 'follow_up', 'backup', 'remind_materials', 'wait', 'replace', 'contact_program', 'thanks'].includes(i.action.type), i.action.type);
          for (const f of i.factors) {
            assert.ok(f.label && typeof f.detail === 'string');
            assert.ok(Number.isInteger(f.pts) && f.pts >= 0);
          }
          if (i.level.key !== 'done') assert.equal(Math.min(100, i.factors.reduce((a, f) => a + f.pts, 0)), i.score);
          if (i.nextCheck) assert.ok(i.nextCheck >= T, `nextCheck in the past: ${s} ${n}`);
        }
      }
    }
  });
  test('closer deadline ranks higher', () => {
    assert.ok(ev(req(), app(5)).score > ev(req(), app(30)).score);
    assert.ok(ev(agreed(), app(1)).score > ev(agreed(), app(20)).score);
  });
  test('level bands', () => {
    assert.equal(ev(req({ status: 'not_asked', askedOn: '' }), app(90)).level.key, 'low');
    assert.equal(ev(req(), app(-1)).level.key, 'urgent');
  });
});

describe('ranking', () => {
  test('needs-you first, then waiting/snoozed, then done; orphans are skipped', () => {
    const data = {
      recommenders: [rec],
      applications: [app(12), { ...app(6), id: 'a2' }],
      requests: [
        req({ id: 'A' }),
        req({ id: 'B', applicationId: 'a2', snoozedUntil: d(3) }),
        req({ id: 'C', status: 'submitted', submittedOn: d(-1) }),
        req({ id: 'D', applicationId: 'missing' }),
      ],
    };
    const ranked = rankAll(data, T);
    assert.deepEqual(ranked.map((i) => i.req.id), ['A', 'B', 'C']);
    assert.deepEqual(nudges(ranked).map((i) => i.req.id), ['A']);
  });
  test('hidden suggestions stay hidden until the status changes', () => {
    const data = { recommenders: [rec], applications: [app(12)], requests: [req({ dismissedStatus: 'asked' })] };
    assert.equal(nudges(rankAll(data, T)).length, 0);
    data.requests[0].dismissedStatus = 'not_asked';
    assert.equal(nudges(rankAll(data, T)).length, 1);
  });
  test('prefs pass through rankAll', () => {
    const data = { recommenders: [rec], applications: [app(14)], requests: [agreed({ askedOn: d(-30) })] };
    assert.equal(nudges(rankAll(data, T)).length, 0);
    assert.equal(nudges(rankAll(data, T, { earlyCheckIn: true })).length, 1);
  });
});

test('responsiveness is learned from replies, and a week of silence counts as slow', () => {
  const mk = (days) => ({ recommenderId: 'r1', askedOn: d(-30), repliedOn: d(-30 + days), status: 'agreed' });
  assert.equal(responsiveness([mk(1), mk(2)], 'r1', T).level, 'fast');
  assert.equal(responsiveness([mk(5)], 'r1', T).level, 'average');
  assert.equal(responsiveness([mk(12)], 'r1', T).level, 'slow');
  assert.equal(responsiveness([{ recommenderId: 'r1', askedOn: d(-12), status: 'asked' }], 'r1', T).level, 'slow');
  assert.equal(responsiveness([{ recommenderId: 'r1', askedOn: d(-3), status: 'asked' }], 'r1', T).level, 'unknown');
  assert.equal(responsiveness([], 'r1', T).level, 'unknown');
});

describe('email drafts', () => {
  const base = { student: { name: 'Ayesha Siddiqui' }, rec, req: req(), mentionDeadline: true, offerMaterials: true, easyOut: true, today: T };
  test('every kind and tone: greeting, signature, no pressure words', () => {
    for (const kind of Object.keys(KINDS)) {
      for (const tone of Object.keys(TONES)) {
        const m = buildEmail({ ...base, kind, tone, app: app(12) });
        assert.match(m.body, /^Dear Dr\. Khan,/);
        assert.match(m.body, /Ayesha Siddiqui$/);
        assert.doesNotMatch(m.body, /urgent|asap|immediately|you must|need a reply|overdue|final notice|right away/i);
        assert.ok(m.subject.length > 10, kind);
      }
    }
  });
  test('options are respected', () => {
    const off = buildEmail({ ...base, kind: 'check_in', tone: 'warm', app: app(12), mentionDeadline: false, offerMaterials: false, easyOut: false });
    assert.doesNotMatch(off.body, /deadline|due|resend|understand/i);
  });
  test('ask: strong letter, easy out, what you will send, portal only after yes', () => {
    const m = buildEmail({ ...base, kind: 'ask', tone: 'warm', app: app(50) });
    assert.match(m.body, /strong letter/);
    assert.match(m.body, /HCI/);
    assert.match(m.body, /CV, transcript/);
    assert.match(m.body, /once you have said yes/);
    assert.match(m.body, /feel free to say no/);
  });
  test('follow-up mentions the original request date', () => {
    assert.match(buildEmail({ ...base, kind: 'check_in', tone: 'warm', app: app(12) }).body, /email of 1 Jun 2026/);
  });
  test('reminders include the upload link; after the deadline the wording changes', () => {
    const a = app(5, { portalUrl: 'https://apply.example.edu/rec' });
    assert.match(buildEmail({ ...base, kind: 'materials', tone: 'warm', app: a }).body, /https:\/\/apply\.example\.edu\/rec/);
    assert.match(buildEmail({ ...base, kind: 'final', tone: 'warm', app: a }).body, /already submitted it/);
    const late = buildEmail({ ...base, kind: 'materials', tone: 'warm', app: app(-2) });
    assert.match(late.body, /which was due/);
    assert.doesNotMatch(late.body, /friendly reminder that it is due/);
  });
  test('thanks for a decline and for a submitted letter', () => {
    assert.match(buildEmail({ ...base, kind: 'thanks', tone: 'warm', app: app(5), req: req({ status: 'declined' }) }).subject, /letting me know/);
    assert.match(buildEmail({ ...base, kind: 'thanks', tone: 'warm', app: app(5), req: req({ status: 'submitted' }) }).body, /let you know how the application goes/);
  });
  test('defaultKind follows the engine suggestion when given', () => {
    assert.equal(defaultKind('asked'), 'check_in');
    assert.equal(defaultKind('agreed'), 'materials');
    assert.equal(defaultKind('declined'), 'thanks');
    assert.equal(defaultKind('agreed', ev(agreed(), app(2))), 'final');
    assert.equal(defaultKind('agreed', ev(agreed(), app(-1))), 'late');
    assert.equal(defaultKind('submitted', { action: { kind: 'bogus' } }), 'thanks');
  });
  test('mailto encodes everything', () => {
    assert.equal(mailto('a@b.c', 'Hi there', 'x&y'), 'mailto:a%40b.c?subject=Hi%20there&body=x%26y');
  });
});
