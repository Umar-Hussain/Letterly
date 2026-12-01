// Follow-up engine. Rule-based and explainable: every point in the score has a label.
// Pure functions only, so it runs (and is tested) in Node too.
//
// Every timing constant cites docs/research-findings.md: "[n.n]" is a numbered bullet there,
// "Impl: <row>" is a row of the "Implications for the follow-up logic" table.
// Constants marked "assumption" have no research source and are our own choice.
import { addDays, clamp, diffDays, dayNum, fmtDay, isValidDate, parseISO, plural, shortName } from './util.js';

export const STATUS = {
  not_asked: { label: 'Not asked yet', short: 'Not asked' },
  asked: { label: 'Asked, waiting', short: 'Asked' },
  reminded: { label: 'Followed up, waiting', short: 'Followed up' },
  agreed: { label: 'Said yes', short: 'Said yes' },
  submitted: { label: 'Submitted', short: 'Submitted' },
  declined: { label: "Can't write", short: "Can't write" },
};
// Mirrors Interfolio / Common App statuses (Requested, Completed, Declined) [1.1], [1.3]; Impl: "Status model".
export const STATUS_ORDER = ['not_asked', 'asked', 'reminded', 'agreed', 'submitted', 'declined'];
export const STEPS = ['not_asked', 'asked', 'reminded', 'agreed', 'submitted'];

/* ------------------------------------------------------------------ */
/* Research-based timing (days)                                        */
/* ------------------------------------------------------------------ */

// Lead time between asking and the deadline.
export const LEAD = {
  ideal: 42, // Impl: "Ideal lead time" — 6 weeks; Buffalo asks at 6 wk [3.5], top of the 4–6 wk cluster [3.2]–[3.5].
  tight: 28, // Impl: "Tight warning" — under 4 weeks, the "best" lead time at Macalester [3.2] and low end of UC [3.3].
  critical: 14, // Impl: "Critical / consider backup" — 2 weeks is the only stated floor [3.2].
  // Assumption: offer the opt-in early check-in only when they were asked 5+ weeks ahead. 5 weeks is the low
  // end of Union's 5–6 wk lead time [3.4]; [3.10], [3.11] support the 2-week check-in itself, not this threshold.
  earlyCheckInMin: 35,
};

// Days we plan for at each stage. Used in the "Deadline" factor wording
// (and shown on the "How suggestions work" screen).
export const NEED = {
  not_asked: LEAD.ideal, // Impl: "Ideal lead time" — ask 6 weeks ahead [3.5].
  asked: LEAD.critical, // The 2-week minimum lead time [3.2], applied to a request that has no yes yet.
  reminded: LEAD.critical, // Same as "asked" [3.2].
  agreed: 7, // Assumption (derived from the T-7 reminder [3.8]): no source says how long writing takes after a yes.
};

// Unanswered request: when to nudge, and how often.
export const NUDGE = {
  after: 7, // Impl: "Nudge if the request is unanswered" — about a week of silence [2.2].
  minBusinessDays: 2, // Impl: same row — never sooner than 48 h / 2 business days; Fri or weekend counts from Tue [2.1].
  // Assumption: bring the nudge forward to the 14-day mark when the deadline is near. Reuses the 2-week
  // lead-time floor [3.2]; [3.2] is about lead time, not about when to nudge.
  capBefore: 14,
  // Impl: "Max unanswered-request nudges" — 1, then office hours or another recommender [2.3]. [2.2] allows a
  // second, firmer nudge; stopping at 1 and escalating is our choice (assumption), kept light as [2.12] advises.
  max: 1,
};

// Reminders once they have said yes.
export const REMIND = {
  early: 14, // Impl: "Optional early check-in" — 2 weeks before [3.10], [3.11]. Opt-in (prefs.earlyCheckIn).
  main: 7, // Impl: "Main pre-deadline reminder" — 7 days before [3.8], [3.9], [3.12].
  // Impl: "Final reminder" — 2 days before, only if not submitted. Sources give 1 d (Interfolio) [3.12] and
  // "if the deadline is close" [3.13]; 2 days is our choice inside that range (assumption).
  final: 2,
  finalShort: 1, // Impl: "Final reminder" — 1 day, matching Interfolio's T-1 [3.12], when under 3 days remain (assumption).
  max: 2, // Impl: "Max reminders per letter before the deadline" — UConn "never more than two" [2.6], [2.7], [3.12].
  strictMax: 1, // Impl: same row — optional "strict" mode with 1 reminder, Buffalo [2.5] (prefs.strict).
};

// Deadline passed and the letter isn't in: one follow-up. Buffalo advises following up after the deadline [3.8];
// doing it 1 day after is our choice (assumption). Impl: "After the deadline passes".
export const AFTER_DEADLINE = 1;

// Portals such as Interfolio email the writer 7 days and 1 day before [1.1], [3.12].
// Impl: "Suppress duplicates" — our reminders should not land on those days.
export const PORTAL_REMINDER_DAYS = [7, 1];

// Backward-compatible names (values re-based on the research):
export const COOLDOWN = 2; // never suggest writing again sooner than 48 h [2.1] (Impl: "Nudge" row).
// Quiet days before a nudge. One research value [2.2] for everyone: no source says reply speed should change
// the timing, so responsiveness only changes the score (assumption), not when we suggest writing.
export const SILENCE = { fast: NUDGE.after, average: NUDGE.after, slow: NUDGE.after, unknown: NUDGE.after };
export const MAX_FOLLOWUPS = REMIND.max; // hard cap on reminders per letter, UConn [2.6].

/* ------------------------------------------------------------------ */
/* Score (0–100). The point values are an assumption; the day bands   */
/* they attach to come from the research above.                        */
/* ------------------------------------------------------------------ */

// Deadline proximity. Bands: past [3.8]; final window ≤2 [3.12]; main window ≤7 [3.8]; under the 2-week
// floor [3.2]; under 4 weeks [3.2]; inside the 6-week ideal [3.5]. Points per band: assumption.
export const DEADLINE_PTS = [
  { max: -1, pts: 45 },
  { max: REMIND.final, pts: 40 },
  { max: REMIND.main, pts: 32 },
  { max: LEAD.critical - 1, pts: 24 },
  { max: LEAD.tight - 1, pts: 14 },
  { max: LEAD.ideal, pts: 6 },
  { max: Infinity, pts: 0 },
];
// Not asked yet / need a new recommender, by lead-time window [3.2]–[3.5]. Points: assumption.
const ASK_PTS = { early: 2, ideal: 12, tight: 32, critical: 45, none: 5 };
// Still no "yes", by lead-time window [3.2], plus "main" = inside the last week (≤7 d, the main reminder window
// [3.8]). Points: assumption. "main" is set so a request a week out with no yes reaches Urgent on proximity alone
// (deadline 32 + main 38 = 70), even before any silence counts.
const NO_YES_PTS = { early: 6, ideal: 6, tight: 12, critical: 20, main: 38, none: 6 };
// Days without a reply: 48 h [2.1], ~1 week [2.2], 2 weeks (the "firmer reminder a week later" [2.2]). Points: assumption.
const QUIET_PTS = [{ min: 14, pts: 28 }, { min: NUDGE.after, pts: 18 }, { min: NUDGE.minBusinessDays, pts: 6 }, { min: 0, pts: 0 }];
const NUDGED_PTS = 10; // already used the one nudge [2.5], [2.6] (points: assumption)
const DECLINED_PTS = 20; // they said no (points: assumption)
const LATE_PTS = 35; // deadline passed, not submitted [3.8] (points: assumption)
const REMINDER_DUE_PTS = 10; // a reminder window is open (points: assumption)
const LAST_DAYS_PTS = 10; // ≤2 days and not submitted [3.12] (points: assumption)
const RESP_PTS = { slow: 8, unknown: 3, average: 2, fast: 0 }; // reply speed (assumption; no source)

// Level thresholds: assumption. A score exactly on a threshold gets that level (score >= min).
export const LEVELS = [
  { min: 70, key: 'urgent', label: 'Urgent' },
  { min: 50, key: 'high', label: 'High risk' },
  { min: 30, key: 'medium', label: 'Medium risk' },
  { min: 0, key: 'low', label: 'Low risk' },
];
export const DONE = { key: 'done', label: 'Done' };

/** Short rules for the "How suggestions work" screen, with their research refs. */
export const RULES = [
  { text: `Ask about ${LEAD.ideal / 7} weeks before the deadline. Under ${LEAD.tight / 7} weeks is short notice, and under ${LEAD.critical / 7} weeks is below the usual minimum.`, ref: '[3.2]–[3.7]' },
  { text: `If there's no reply, follow up after about ${NUDGE.after} days, never within 2 working days. An email sent on a Friday or weekend counts from Tuesday.`, ref: '[2.1], [2.2]' },
  { text: `If the deadline is near, we bring the follow-up forward to when there are ${NUDGE.capBefore} days left, the usual minimum notice. This timing is our own estimate.`, ref: '[3.2]' },
  { text: `After ${NUDGE.max} follow-up with no reply, try their office hours or ask someone else.`, ref: '[2.3], [2.12]' },
  { text: `Once they say yes: one reminder ${REMIND.main} days before the deadline and, only if the letter isn't in, a short one close to the deadline (we use ${REMIND.final} days). Never more than ${REMIND.max}.`, ref: '[2.6], [3.8], [3.12], [3.13]' },
  { text: `If the deadline passes without the letter, send one follow-up (we suggest the next day), then check with the program.`, ref: '[3.8]' },
  { text: 'When the letter is in, say thank you, and later tell them how it went.', ref: '[2.17]' },
];

const NO_DEADLINE_DAYS = 999; // kept for sorting: undated letters sort last
const UNKNOWN_RESP = { level: 'unknown', avg: null, n: 0, label: 'No replies yet to learn from' };

const levelFor = (score) => LEVELS.find((l) => score >= l.min) || LEVELS[LEVELS.length - 1];
const later = (a, b) => (dayNum(a) >= dayNum(b) ? a : b);
const weekday = (iso) => parseISO(iso).getUTCDay();
const isWeekendish = (iso) => [0, 5, 6].includes(weekday(iso)); // Fri, Sat, Sun [2.1]

/** Latest date the student wrote: the request or the newest follow-up. Ignores invalid dates. */
export function lastContact(req) {
  let d = isValidDate(req.askedOn) ? req.askedOn : null;
  for (const f of req.followUps || []) {
    if (f && isValidDate(f.on) && (!d || dayNum(f.on) > dayNum(d))) d = f.on;
  }
  return d;
}

/** The date n business days after iso (Fri, Sat or Sun + 2 → Tue) [2.1]. */
export function businessFloor(iso, n = NUDGE.minBusinessDays) {
  let d = iso;
  let count = 0;
  while (count < n) {
    d = addDays(d, 1);
    const w = weekday(d);
    if (w !== 0 && w !== 6) count++;
  }
  return d;
}

/** When to nudge an unanswered message sent on `lc`: a week later, sooner if the deadline is near, never before the 2-business-day floor. */
export function nudgeDate(lc, deadline) {
  let on = addDays(lc, NUDGE.after); // [2.2]
  if (deadline && isValidDate(deadline)) {
    const cap = addDays(deadline, -NUDGE.capBefore); // Impl: "Cap it at the 14-day mark"
    if (dayNum(cap) < dayNum(on)) on = cap;
  }
  const floor = businessFloor(lc); // [2.1]
  return dayNum(on) < dayNum(floor) ? floor : on;
}

/** 'early' (> 6 wk), 'ideal' (4–6 wk), 'tight' (2–4 wk), 'critical' (< 2 wk), 'past', or 'none'. */
export function deadlineWindow(daysLeft, hasDeadline = true) {
  if (!hasDeadline) return 'none';
  if (daysLeft < 0) return 'past';
  if (daysLeft > LEAD.ideal) return 'early';
  if (daysLeft >= LEAD.tight) return 'ideal';
  if (daysLeft >= LEAD.critical) return 'tight';
  return 'critical';
}

/** True if the portal sends its own reminders (Interfolio does, 7 d and 1 d before [1.1]). */
export function portalReminds(app) {
  if (!app) return false;
  if (typeof app.portalReminders === 'boolean') return app.portalReminders;
  return /interfolio/i.test(String(app.portalUrl || ''));
}

/** "is in 12 days", "is tomorrow", "is today", "passed 3 days ago" */
function deadlineWords(n) {
  if (n < 0) return `passed ${plural(-n, 'day')} ago`;
  if (n === 0) return 'is today';
  if (n === 1) return 'is tomorrow';
  return `is in ${n} days`;
}

const ago = (n) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${plural(n, 'day')} ago`);

/** How quickly someone usually replies, learned from their earlier requests. */
export function responsiveness(requests, recId, today) {
  const samples = [];
  for (const r of requests) {
    if (r.recommenderId !== recId || !isValidDate(r.askedOn)) continue;
    if (isValidDate(r.repliedOn)) {
      const d = diffDays(r.repliedOn, r.askedOn);
      if (d >= 0) samples.push(d);
    } else if (r.status === 'asked' || r.status === 'reminded') {
      const w = diffDays(today, r.askedOn);
      if (w >= NUDGE.after) samples.push(w); // a week of silence [2.2] counts as a slow reply
    }
  }
  if (!samples.length) return { ...UNKNOWN_RESP };
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
  // ≤ 2 business days is "fast" [2.1]; within the usual week [2.2] is "average". Labels only (assumption).
  const level = avg <= 3 ? 'fast' : avg <= NUDGE.after ? 'average' : 'slow';
  const days = Math.max(1, Math.round(avg));
  const words = { fast: 'Usually replies within', average: 'Usually replies in about', slow: 'Tends to take' };
  return { level, avg, n: samples.length, label: `${words[level]} ${plural(days, 'day')}` };
}

function deadlineFactor(daysLeft, hasDeadline, stage) {
  if (!hasDeadline) return ['No deadline set', 0, 'Add the letter deadline so the timing advice can work.', ''];
  const pts = DEADLINE_PTS.find((b) => daysLeft <= b.max).pts;
  if (daysLeft < 0) return ['Deadline passed', pts, `The deadline was ${plural(-daysLeft, 'day')} ago.`, '[3.8]'];
  if (daysLeft === 0) return ['Deadline', pts, 'The deadline is today.', '[3.12]'];
  const left = `${plural(daysLeft, 'day')} left.`;
  if (stage === 'not_asked') return ['Deadline', pts, `${left} Asking about ${plural(NEED.not_asked / 7, 'week')} ahead is ideal.`, '[3.5]'];
  if (stage === 'agreed') return ['Deadline', pts, `${left} Once they've said yes, we plan for about ${plural(NEED.agreed, 'day')} (our estimate).`, 'assumption'];
  return ['Deadline', pts, `${left} ${plural(NEED[stage] / 7, 'week')} is the usual minimum notice for a letter.`, '[3.2]'];
}

function askFactor(win, askBy, label) {
  const pts = ASK_PTS[win] ?? ASK_PTS.none;
  const detail = {
    none: 'No deadline yet, so we can’t time the request.',
    early: `Asking by ${fmtDay(askBy)} gives them six weeks.`,
    ideal: 'Four to six weeks’ notice is usual.',
    tight: 'Under four weeks is short notice.',
    critical: 'Under two weeks is below the usual minimum.',
    past: 'The deadline has passed.',
  }[win];
  return [label, pts, detail, '[3.2]–[3.7]'];
}

/** Score, level, suggested action and a short human reason for one letter request.
 *  opts.prefs (optional): { earlyCheckIn: bool, strict: bool } */
/** The day a request was declined: the reply date, else the newest "declined" history entry. */
function declinedOn(req) {
  if (isValidDate(req.repliedOn)) return req.repliedOn;
  const h = (req.history || []).filter((x) => x && x.status === 'declined' && isValidDate(x.on));
  return h.length ? h[h.length - 1].on : null;
}

/**
 * For a declined request: the other request that covers its place, or null.
 * Another non-declined request for the same program counts as the replacement when it was added
 * on or after the decline, or when the program now has as many active requests as letters it needs
 * (so a co-writer who was already on the list is not mistaken for a replacement).
 * Returns { req, rec } (rec may be undefined when recommenders aren't given).
 */
export function replacementFor(req, requests = [], recommenders = [], app = null) {
  if (!req || req.status !== 'declined') return null;
  const others = (requests || []).filter((q) => q && q.id !== req.id && q.applicationId === req.applicationId && q.status !== 'declined'
    && (!recommenders.length || recommenders.some((r) => r.id === q.recommenderId)));
  if (!others.length) return null;
  const since = declinedOn(req);
  const newer = since ? others.filter((q) => isValidDate(q.createdOn) && dayNum(q.createdOn) >= dayNum(since)) : [];
  const needed = Number(app?.lettersNeeded) > 0 ? Number(app.lettersNeeded) : null;
  const pick = newer.length ? newer[newer.length - 1] : needed !== null && others.length >= needed ? others[others.length - 1] : null;
  if (!pick) return null;
  return { req: pick, rec: recommenders.find((r) => r.id === pick.recommenderId) };
}

/** opts.replacedBy (optional): { req, rec } from replacementFor, for a declined request. */
export function evaluate(req, { today, rec, app, resp, prefs, replacedBy } = {}) {
  resp = resp || UNKNOWN_RESP;
  prefs = prefs || {};
  const who = shortName(rec);
  const hasDeadline = !!(app && isValidDate(app.deadline));
  const deadline = hasDeadline ? app.deadline : null;
  const daysLeft = hasDeadline ? diffDays(deadline, today) : NO_DEADLINE_DAYS;
  const win = deadlineWindow(daysLeft, hasDeadline);
  const lc = lastContact(req);
  const since = lc ? Math.max(0, diffDays(today, lc)) : 0;
  const follows = (req.followUps || []).filter((f) => f && isValidDate(f.on));
  const followCount = (req.followUps || []).length;
  const leadTime = hasDeadline && isValidDate(req.askedOn) ? diffDays(deadline, req.askedOn) : null;
  const out = {
    req, rec, app, status: req.status, daysLeft, since, lastContact: lc, resp, followCount,
    noDeadline: !hasDeadline, window: win, leadTime, portalReminders: portalReminds(app),
    factors: [], nextCheck: null, action: { type: 'none', label: '', due: false }, reason: '', score: 0,
  };
  let score = 0;
  const add = (label, pts, detail, ref = '') => { out.factors.push({ label, pts, detail, ref }); score += pts; };
  const addF = (f) => add(...f);
  const respFactor = () => add('How they usually reply', RESP_PTS[resp.level] ?? 0, resp.label || UNKNOWN_RESP.label, 'assumption');
  const done = (o) => finish(o, req, today, score);
  const dw = deadlineWords(daysLeft);

  /* Submitted: thank them, later share the outcome [2.17]. */
  if (req.status === 'submitted') {
    const thanked = (req.history || []).some((h) => /thank/i.test(h?.note || ''));
    out.thanked = thanked;
    out.level = DONE;
    out.action = thanked
      ? { type: 'thanks', label: 'All done', due: false, kind: 'outcome' }
      : { type: 'thanks', label: 'Say thank you', due: false, kind: 'thanks' };
    const when = isValidDate(req.submittedOn) ? ` on ${fmtDay(req.submittedOn)}` : '';
    out.reason = thanked
      ? `Submitted${when}, and you've said thanks. When you hear back, let ${who} know how it went.`
      : `Submitted${when}. A short thank-you goes a long way.`;
    return finish(out, req, today);
  }

  /* Declined: thank them [2.10] and find someone else. */
  if (req.status === 'declined' && replacedBy) {
    // Someone else now covers this letter, so nothing more is needed here.
    const other = replacedBy.rec ? shortName(replacedBy.rec) : 'someone else';
    const asked = replacedBy.req && replacedBy.req.status !== 'not_asked';
    const thanked = (req.history || []).some((h) => /thank/i.test(h?.note || ''));
    add('Replacement in place', 0, `${asked ? "You've asked" : "You've added"} ${other} for this program instead.`, '');
    out.replaced = true;
    out.action = { type: 'replaced', label: 'Nothing to do', due: false, kind: 'thanks' };
    out.reason = `${who} can't write this one. ${asked ? "You've asked" : "You've added"} ${other} instead, so this letter is covered.${thanked ? '' : ` A short thank-you to ${who} is still a kind touch.`}`;
    return done(out);
  }

  if (req.status === 'declined') {
    add("They can't write it", DECLINED_PTS, `${who} said no to this letter.`, '[1.1]');
    addF(deadlineFactor(daysLeft, hasDeadline, 'not_asked'));
    addF(askFactor(win, hasDeadline ? addDays(deadline, -LEAD.ideal) : null, 'Time to find someone new'));
    out.action = { type: 'replace', label: 'Ask someone else', due: true, kind: 'thanks' };
    out.reason = !hasDeadline
      ? `${who} can't write this one. Thank them, then ask someone else.`
      : daysLeft < 0
        ? `${who} can't write this one and the deadline ${dw}. Ask the program if a late letter from someone else is possible.`
        : `${who} can't write this one, and your deadline ${dw}. Thank them, then ask someone else.`;
    out.nextCheck = today;
    return done(out);
  }

  /* Deadline passed, letter not in. */
  if (hasDeadline && daysLeft < 0) {
    addF(deadlineFactor(daysLeft, true, req.status));
    add('Not marked submitted', LATE_PTS, 'This letter is not marked as submitted.', '[3.8]');
    respFactor();
    if (req.status === 'agreed') {
      // One follow-up the day after [3.8], at least 48 h after the last message [2.1].
      const postSent = follows.some((f) => dayNum(f.on) > dayNum(deadline));
      out.remindersSent = follows.filter((f) => dayNum(f.on) > dayNum(deadline)).length;
      if (!postSent) {
        const dueOn = lc ? later(addDays(deadline, AFTER_DEADLINE), addDays(lc, COOLDOWN)) : addDays(deadline, AFTER_DEADLINE);
        if (dayNum(today) >= dayNum(dueOn)) {
          out.action = { type: 'remind_materials', label: 'Send one follow-up', due: true, kind: 'late' };
          out.reason = `The deadline ${dw} and ${who}'s letter isn't marked submitted. Check the portal, then send one polite follow-up.`;
          out.nextCheck = today;
        } else {
          out.action = { type: 'wait', label: `Wait until ${fmtDay(dueOn)}`, due: false };
          out.reason = `You wrote ${ago(since)}. If the portal still shows no letter on ${fmtDay(dueOn)}, send one polite follow-up.`;
          out.nextCheck = dueOn;
        }
      } else {
        out.action = { type: 'contact_program', label: 'Check with the program', due: true };
        out.reason = `You've followed up since the deadline. If the portal still shows no letter, ask the program whether they can accept it late.`;
        out.nextCheck = today;
      }
      return done(out);
    }
    out.action = { type: 'contact_program', label: 'Check with the program', due: true };
    out.reason = req.status === 'not_asked'
      ? `The deadline ${dw}. Ask the program if they still accept letters before you ask ${who}.`
      : `The deadline ${dw} and ${who} hasn't said yes. Ask the program if they still accept letters, or if someone else could write one.`;
    out.nextCheck = today;
    return done(out);
  }

  /* Not asked yet: ask 6 weeks out [3.5]; warn under 4 [3.2]; critical under 2 [3.2]. */
  if (req.status === 'not_asked') {
    const askBy = hasDeadline ? addDays(deadline, -LEAD.ideal) : null;
    addF(deadlineFactor(daysLeft, hasDeadline, 'not_asked'));
    addF(askFactor(win, askBy, 'Not asked yet'));
    respFactor();
    if (!hasDeadline) {
      out.action = { type: 'ask', label: 'Add the deadline first', due: false, kind: 'ask' };
      out.reason = `Add the letter deadline and we'll tell you when to ask ${who}. Six weeks before it is ideal.`;
    } else if (win === 'early') {
      out.action = { type: 'ask', label: `Ask by ${fmtDay(askBy)}`, due: false, kind: 'ask' };
      out.reason = `No rush. Ask ${who} by ${fmtDay(askBy)} and they'll have a comfortable six weeks.`;
      out.nextCheck = askBy;
    } else if (win === 'ideal') {
      out.action = { type: 'ask', label: 'Ask this week', due: true, kind: 'ask' };
      out.reason = `Your deadline ${dw}. Ask ${who} now: four to six weeks' notice is usual.`;
      out.nextCheck = today;
    } else if (win === 'tight') {
      out.action = { type: 'ask', label: 'Ask today', due: true, kind: 'ask' };
      out.reason = `Your deadline ${dw}, which is short notice. Ask ${who} today and mention the date.`;
      out.nextCheck = today;
    } else {
      out.action = { type: 'ask', label: 'Ask today', due: true, kind: 'ask' };
      out.reason = `Your deadline ${dw}, under the usual two weeks. Ask ${who} today, and line up a second person in case.`;
      out.nextCheck = today;
    }
    return done(out);
  }

  /* Asked, no yes yet: one nudge after ~7 quiet days [2.2], never < 2 business days [2.1],
     then office hours or a backup [2.3]. */
  if (req.status === 'asked' || req.status === 'reminded') {
    addF(deadlineFactor(daysLeft, hasDeadline, req.status));
    const quiet = QUIET_PTS.find((b) => since >= b.min).pts;
    add('Quiet since your last message', quiet, since === 0 ? 'You wrote today.' : `${plural(since, 'day')} without a reply.`, '[2.1], [2.2]');
    const lastWeek = hasDeadline && daysLeft <= REMIND.main;
    add('No yes yet', lastWeek ? NO_YES_PTS.main : NO_YES_PTS[win] ?? NO_YES_PTS.none,
      lastWeek ? 'A week or less left and they haven’t agreed.' : win === 'critical' ? 'Under two weeks left and they haven’t agreed.' : 'They haven’t agreed to write it yet.',
      lastWeek ? '[3.2], [3.8]' : '[3.2]');
    const capped = followCount >= NUDGE.max;
    if (capped) add('Already followed up', NUDGED_PTS, `You've followed up ${plural(followCount, 'time')} with no reply.`, '[2.5], [2.6]');
    respFactor();
    out.remindersSent = followCount;
    if (!lc) {
      out.action = { type: 'wait', label: 'Add the date you asked', due: false };
      out.reason = `Add the date you asked ${who}, so we can tell you when a follow-up is fine.`;
      return done(out);
    }
    const dueOn = nudgeDate(lc, deadline);
    const isDue = dayNum(today) >= dayNum(dueOn);
    out.nextCheck = isDue ? today : dueOn;
    const weekendNote = !isDue && isWeekendish(lc) && dueOn === businessFloor(lc);
    if (!capped) {
      if (isDue) {
        out.action = { type: 'follow_up', label: 'Follow up today', due: true, kind: 'check_in' };
        out.reason = hasDeadline
          ? `${who} hasn't replied in ${plural(since, 'day')} and your deadline ${dw}.`
          : `${who} hasn't replied in ${plural(since, 'day')}. A short, polite follow-up is fine now.`;
      } else {
        out.action = { type: 'wait', label: `Wait until ${fmtDay(dueOn)}`, due: false };
        out.reason = weekendNote
          ? `You wrote over the weekend, when replies are slower. Give ${who} until ${fmtDay(dueOn)} before a follow-up.`
          : since === 0
            ? `You wrote today. If there's no reply, follow up on ${fmtDay(dueOn)}.`
            : `${who} has had ${plural(since, 'day')}. If there's no reply, follow up on ${fmtDay(dueOn)}.`;
      }
    } else if (isDue) {
      out.action = { type: 'backup', label: 'Try office hours or a backup', due: true, kind: 'second' };
      const lastFu = follows.length ? follows.reduce((a, f) => (dayNum(f.on) > dayNum(a) ? f.on : a), follows[0].on) : null;
      const sinceAsk = isValidDate(req.askedOn) ? Math.max(0, diffDays(today, req.askedOn)) : since;
      out.reason = `${who} hasn't replied in ${plural(sinceAsk, 'day')}, even after your follow-up${lastFu ? ` on ${fmtDay(lastFu)}` : ''}. Try their office hours, or ask someone else as a backup.`;
    } else {
      out.action = { type: 'wait', label: `Wait until ${fmtDay(dueOn)}`, due: false };
      out.reason = `You followed up ${ago(since)}. If there's still no reply by ${fmtDay(dueOn)}, try office hours or ask a backup.`;
    }
    return done(out);
  }

  /* Agreed: main reminder 7 d before [3.8], final 2 d before if not in [3.12], max 2 [2.6]. */
  addF(deadlineFactor(daysLeft, hasDeadline, 'agreed'));
  const sinceYesFrom = isValidDate(req.agreedOn) ? req.agreedOn : null;
  const after = sinceYesFrom ? follows.filter((f) => dayNum(f.on) >= dayNum(sinceYesFrom)) : follows;
  const cap = prefs.strict ? REMIND.strictMax : REMIND.max;
  out.remindersSent = after.length;
  out.remindersLeft = Math.max(0, cap - after.length);
  if (!hasDeadline) {
    respFactor();
    out.action = { type: 'wait', label: 'Nothing to do yet', due: false };
    out.reason = `${who} said yes. Add the deadline and we'll time one friendly reminder for a week before it.`;
    return done(out);
  }
  const portal = out.portalReminders;
  // Windows, latest first. With portal reminders, the main one moves to T-6 so it doesn't land on the portal's
  // T-7 email [1.1] (assumption: one day after the portal's T-7; no source names a day).
  const windows = [];
  if (prefs.earlyCheckIn && leadTime !== null && leadTime >= LEAD.earlyCheckInMin) windows.push({ key: 'early', day: REMIND.early });
  windows.push({ key: 'main', day: portal ? REMIND.main - 1 : REMIND.main });
  windows.push({ key: 'final', day: REMIND.final });
  const sentSince = (day) => after.some((f) => dayNum(f.on) >= dayNum(deadline) - day);
  let cur = null;
  for (const w of windows) if (daysLeft <= w.day) cur = w;
  const nextWin = windows.find((w) => w.day < (cur ? cur.day : Infinity) && daysLeft > w.day);
  const openNow = cur && !sentSince(cur.day) && after.length < cap;
  if (daysLeft <= REMIND.final) add('Not submitted yet', LAST_DAYS_PTS, 'The letter isn’t marked as submitted.', '[3.12]');
  if (openNow) add('Reminder due', REMINDER_DUE_PTS, cur.key === 'final' ? 'A short last reminder fits now.' : 'A friendly reminder fits now.', cur.key === 'final' ? '[3.12], [3.13]' : '[3.8], [3.9]');
  respFactor();

  if (openNow) {
    // 48 h since the last message [2.1]; inside the last day, 1 day is enough [3.12] (unless the portal emails at T-1 [1.1]).
    const gap = cur.key === 'final' && daysLeft <= REMIND.finalShort && !portal ? 1 : COOLDOWN;
    if (since >= gap || !lc) {
      const label = { early: 'Check in', main: 'Send a friendly reminder', final: 'Send a short last reminder' }[cur.key];
      out.action = { type: 'remind_materials', label, due: true, kind: cur.key === 'final' ? 'final' : 'materials' };
      out.reason = cur.key === 'final'
        ? `Your deadline ${dw} and ${who}'s letter isn't marked submitted. One short reminder is fine now.`
        : `${who} said yes and your deadline ${dw}. A short reminder with the upload link helps now.`;
      out.nextCheck = today;
    } else {
      const on = addDays(lc, gap);
      out.action = { type: 'wait', label: `Wait until ${fmtDay(on)}`, due: false };
      out.reason = `You wrote ${ago(since)}. A friendly reminder on ${fmtDay(on)} is fine if the letter isn't in.`;
      out.nextCheck = on;
    }
    return done(out);
  }

  out.action = { type: 'wait', label: 'Nothing to do yet', due: false };
  if (after.length >= cap) {
    out.nextCheck = addDays(deadline, AFTER_DEADLINE);
    out.reason = `${who} said yes and you've sent ${plural(after.length, 'reminder')}, which is plenty. If the letter isn't in by ${fmtDay(deadline)}, follow up the day after.`;
  } else if (nextWin) {
    out.nextCheck = addDays(deadline, -nextWin.day);
    out.reason = after.length
      ? `${who} said yes and you've reminded them. If the letter isn't in, one short reminder around ${fmtDay(out.nextCheck)} is fine.`
      : `${who} said yes. One friendly reminder around ${fmtDay(out.nextCheck)} is plenty.`;
  } else {
    out.nextCheck = addDays(deadline, AFTER_DEADLINE);
    out.reason = `${who} said yes and you've reminded them. If the letter isn't in by ${fmtDay(deadline)}, follow up the day after.`;
  }
  return done(out);
}

function finish(out, req, today, score) {
  if (score !== undefined) {
    out.score = clamp(Math.round(score), 0, 100);
    out.level = levelFor(out.score);
  }
  out.snoozed = !!(req.snoozedUntil && isValidDate(req.snoozedUntil) && diffDays(req.snoozedUntil, today) > 0);
  out.snoozedUntil = out.snoozed ? req.snoozedUntil : null;
  out.dismissed = !!(req.dismissedStatus && req.dismissedStatus === req.status && out.level.key !== 'done');
  out.quiet = out.snoozed || out.dismissed;
  // A snooze pushes the next check to the day it ends.
  if (out.snoozed && out.nextCheck && dayNum(out.nextCheck) < dayNum(req.snoozedUntil)) out.nextCheck = req.snoozedUntil;
  out.needsYou = out.action.due && !out.quiet && out.level.key !== 'done';
  return out;
}

/** Evaluate every request. Groups: needs you, then the rest, then done. Inside a group: higher risk level first,
 *  then the sooner deadline, then the higher score. Sorting by level before score means a few points of
 *  difference inside one level never put a later deadline ahead of a sooner one. */
export function rankAll({ recommenders, applications, requests }, today, prefs) {
  const recs = new Map(recommenders.map((r) => [r.id, r]));
  const apps = new Map(applications.map((a) => [a.id, a]));
  const resps = new Map();
  const sameApp = (req) => requests.filter((q) => q.applicationId === req.applicationId && recs.has(q.recommenderId));
  const items = requests
    .filter((q) => recs.has(q.recommenderId) && apps.has(q.applicationId))
    .map((req) => {
      if (!resps.has(req.recommenderId)) resps.set(req.recommenderId, responsiveness(requests, req.recommenderId, today));
      return evaluate(req, { today, rec: recs.get(req.recommenderId), app: apps.get(req.applicationId), resp: resps.get(req.recommenderId), prefs,
        replacedBy: req.status === 'declined' ? replacementFor(req, sameApp(req), recommenders, apps.get(req.applicationId)) : null });
    });
  const group = (i) => (i.level.key === 'done' ? 2 : i.needsYou ? 0 : 1);
  const rank = (i) => { const n = LEVELS.indexOf(i.level); return n < 0 ? LEVELS.length : n; };
  items.sort((a, b) => group(a) - group(b) || rank(a) - rank(b) || a.daysLeft - b.daysLeft || b.score - a.score);
  return items;
}

export const nudges = (ranked) => ranked.filter((i) => i.needsYou);
