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
