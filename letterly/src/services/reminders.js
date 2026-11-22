// Reminders that help instead of nag.
// On Android: real local notifications, planned for the next 14 days and recomputed every time the
// requests change. The plan follows docs/research-findings.md:
//  - At most one notification per day, whatever the mode.
//  - A request is announced on the day it starts needing you, not again every day after.
//    Each future day is evaluated as that day, so a wait that ends or a reminder window that opens
//    (7 days before, 2 days before, the optional 14-day check-in) lands on the right morning.
//  - Snoozed and hidden suggestions never notify (the engine marks them quiet).
//  - If the program's portal emails the writer itself (Interfolio: 7 days and 1 day before [1.1], [3.12]),
//    we don't prompt the student to write on those same days. Impl: "Suppress duplicates".
//  - Day-level timing only: inexact alarms with allowWhileIdle, never exact alarms [4.12], [4.13].
// On the web there is no background delivery, so My requests shows what needs you when opened.
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from './firebase.js';
import { addDays, diffDays, parseISO, plural, shortName } from '../lib/util.js';
import { rankAll, PORTAL_REMINDER_DAYS } from '../lib/engine.js';

export const MODES = {
  daily: { label: 'On days something needs you', hint: 'One notification at most, only on days a request needs you.' },
  urgent: { label: 'Only when it’s urgent', hint: 'Only for requests at urgent or high risk.' },
  weekly: { label: 'Monday summary', hint: 'One notification each Monday with the week ahead.' },
  off: { label: 'Off', hint: 'No notifications. My requests still shows what needs you.' },
};

const BASE_ID = 4100;
const ID_RANGE = 100;
const DAYS_AHEAD = 14;
const URGENT_LEVELS = new Set(['urgent', 'high']);

export const supported = () => isNative;

/** The engine preferences stored in the profile settings. */
export function prefsFrom(settings) {
  return { earlyCheckIn: !!settings?.earlyCheckIn, strict: !!settings?.strict };
}

export async function permission() {
  if (!isNative) return 'unsupported';
  try { return (await LocalNotifications.checkPermissions()).display; } catch { return 'denied'; }
}

export async function askPermission() {
  if (!isNative) return 'unsupported';
  try { return (await LocalNotifications.requestPermissions()).display; } catch { return 'denied'; }
}

/** True when the portal itself emails the writer on this day, for a letter the writer agreed to. */
function portalDay(item, day) {
  if (!item.portalReminders || item.status !== 'agreed' || !item.app?.deadline) return false;
  return PORTAL_REMINDER_DAYS.includes(diffDays(item.app.deadline, day));
}

/** Evaluate every request as it will look on each of the next days. */
function lookAhead(data, today, prefs) {
  const days = [];
  for (let d = 0; d < DAYS_AHEAD; d++) {
    const day = addDays(today, d);
    const items = rankAll(data, day, prefs);
    days.push({ d, day, items, byId: new Map(items.map((i) => [i.req.id, i])) });
  }
  return days;
}

const needs = (i) => !!i && i.needsYou && !i.quiet && i.level.key !== 'done';

/**
 * Requests to announce on each day: the day a request starts needing you (or today, for anything
 * already due). A portal email day moves the announcement to the next day that is not one.
 */
function announcements(days, qualifies = needs) {
  const out = days.map(() => []);
  const seen = new Set();
  for (const { d, items } of days) {
    for (const item of items) {
      const id = item.req.id;
      if (!qualifies(item)) { seen.delete(id); continue; } // it can come back later, e.g. after a wait
      if (seen.has(id)) continue;
      seen.add(id);
      let at = d;
      while (at < days.length && portalDay(days[at].byId.get(id) || item, days[at].day)) at++;
      if (at >= days.length) continue;
      const later = days[at].byId.get(id);
      if (!qualifies(later)) continue; // done or no longer due by then
      out[at].push(later);
    }
  }
  // Keep the engine's order (most at risk first) within a day.
  for (let k = 0; k < out.length; k++) {
    const order = new Map(days[k].items.map((i, n) => [i.req.id, n]));
    out[k].sort((a, b) => order.get(a.req.id) - order.get(b.req.id));
  }
  return out;
}

function atHour(day, hour) {
  const p = parseISO(day);
  return new Date(p.getUTCFullYear(), p.getUTCMonth(), p.getUTCDate(), hour, 0, 0);
}

function message(list, weekly) {
  const first = list[0];
  const who = shortName(first.rec);
  const program = first.app?.program || 'Your application';
  if (weekly) {
    return list.length === 1
      ? { title: `This week: check in with ${who}`, body: `${program}: ${first.action.label.toLowerCase()}.` }
      : { title: `${plural(list.length, 'request')} need you this week`, body: `Start with ${who} (${program}).` };
  }
  return list.length === 1
    ? { title: `Time to check in with ${who}`, body: `${program}: ${first.action.label.toLowerCase()}.` }
    : { title: `${plural(list.length, 'request')} need you today`, body: `Start with ${who} (${program}).` };
}

/** Plan the notifications (pure, so it can be reasoned about without a device). */
export function plan(data, settings, today, now = new Date()) {
  const mode = settings?.reminderMode || 'daily';
  if (mode === 'off') return [];
  const hour = Number(settings?.reminderHour ?? 9);
  const days = lookAhead(data, today, prefsFrom(settings));
  // In "urgent" mode a request is announced when it becomes urgent or high risk, not when it first comes due.
  const due = announcements(days, mode === 'urgent' ? (i) => needs(i) && URGENT_LEVELS.has(i.level.key) : needs);
  const plans = [];

  for (const { d, day } of days) {
    const at = atHour(day, hour);
    if (at <= now) continue;
    let list;
    if (mode === 'weekly') {
      if (at.getDay() !== 1) continue;
      // Everything that needs you this Monday, plus what starts needing you in the six days after.
      const ids = new Set();
      list = [];
      for (let k = d; k < Math.min(d + 7, days.length); k++) {
        const src = k === d ? days[k].items.filter(needs) : due[k];
        for (const i of src) if (!ids.has(i.req.id)) { ids.add(i.req.id); list.push(i); }
      }
    } else {
      // Day 0 lists everything already due; later days list only what starts that day.
      list = due[d];
    }
    if (!list.length) continue;
    const { title, body } = message(list, mode === 'weekly');
    plans.push({
      id: BASE_ID + d, // one id per day: never more than one notification a day
      title,
      body,
      schedule: { at, allowWhileIdle: true },
      extra: { route: list.length === 1 ? `#/letter/${list[0].req.id}` : '#/' },
    });
  }
  return plans;
}

export async function reschedule(data, profile, today) {
  if (!isNative || !profile) return;
  try {
    const pending = await LocalNotifications.getPending();
    const ours = pending.notifications.filter((n) => n.id >= BASE_ID && n.id < BASE_ID + ID_RANGE);
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
    if ((profile.settings?.reminderMode || 'daily') === 'off' || (await permission()) !== 'granted') return;
    const plans = plan(data, profile.settings, today);
    if (plans.length) await LocalNotifications.schedule({ notifications: plans });
  } catch {
    // Reminders are a convenience. If the system refuses, the app still shows everything on open.
  }
}

export async function cancelAll() {
  if (!isNative) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  } catch { /* nothing to cancel */ }
}

/** Open the right screen when a notification is tapped. */
export function onTap(cb) {
  if (!isNative) return;
  LocalNotifications.addListener('localNotificationActionPerformed', (e) => cb(e.notification?.extra?.route || '#/'));
}
