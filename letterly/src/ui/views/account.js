// Account: name, reminders, appearance, export, sign out, delete account. Plus "How suggestions work".
import { esc, plural } from '../../lib/util.js';
import { RULES, LEVELS, LEAD, NEED, REMIND, PORTAL_REMINDER_DAYS } from '../../lib/engine.js';
import { icon, field, select } from '../components.js';
import { MODES, supported } from '../../services/reminders.js';
import { providerOf } from '../../services/auth.js';

/* ---------- Where the rules come from (numbers match docs/research-findings.md) ---------- */
const SOURCES = {
  '1.1': 'Interfolio help', '1.6': 'UConn Career Center',
  '2.1': 'Duke Academic Resource Center', '2.2': 'GradCafe forum advice', '2.3': 'Houston Chronicle careers advice',
  '2.5': 'University at Buffalo', '2.6': 'UConn Career Center', '2.7': 'Union College', '2.10': 'UConn Career Center',
  '2.17': 'Buffalo, UConn and the University of Cincinnati',
  '3.1': 'Boston University', '3.2': 'Macalester College', '3.3': 'University of Cincinnati', '3.4': 'Union College',
  '3.5': 'University at Buffalo', '3.6': 'Wellesley College', '3.7': 'UConn Career Center', '3.8': 'University at Buffalo',
  '3.9': 'Boston University and Macalester', '3.10': 'University of Cincinnati', '3.11': 'Union College',
  '3.12': 'Interfolio help', '3.13': 'UConn Career Center',
};

/** "[3.2]–[3.7]" or "[2.1], [2.2]" → ['3.2', '3.3', …]. Unknown shapes give an empty list. */
function refIds(ref) {
  const ids = [];
  for (const part of String(ref || '').split(',')) {
    const nums = [...part.matchAll(/\[?(\d+)\.(\d+)\]?/g)].map((m) => [Number(m[1]), Number(m[2])]);
    if (nums.length === 2 && /[–-]/.test(part) && nums[0][0] === nums[1][0]) {
      for (let n = nums[0][1]; n <= nums[1][1]; n++) ids.push(`${nums[0][0]}.${n}`);
    } else nums.forEach(([a, b]) => ids.push(`${a}.${b}`));
  }
  return ids;
}

function sourceLine(ref) {
  if (!ref) return '';
  const names = [...new Set(refIds(ref).map((id) => SOURCES[id]).filter(Boolean))];
  const label = names.length ? `Based on ${names.join(', ')}` : 'Based on published guidance';
  return `<span class="rule-src">${esc(label)} <span class="rule-ref">${esc(ref)}</span></span>`;
}

const WEEKS = (days) => {
  const w = days / 7;
  return Number.isInteger(w) ? `${w} ${w === 1 ? 'week' : 'weeks'}` : `${days} days`;
};

export function accountView(ctx, perm) {
  const p = ctx.profile;
  const s = p.settings || {};
  const hours = Array.from({ length: 15 }, (_, i) => i + 7).map((h) => ({ value: h, label: `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? 'pm' : 'am'}` }));
  const native = supported();
  const permNote = !native
    ? 'Reminders arrive as phone notifications in the Android app. Here in the browser, My requests shows what needs you whenever you open it.'
    : perm === 'granted' ? 'Notifications are on for Letterly. You’ll get one at most each day.'
      : perm === 'denied' ? 'Notifications are blocked. Turn them on in your phone’s Settings → Apps → Letterly → Notifications.'
        : 'Letterly needs your permission to send notifications.';
  const mode = MODES[s.reminderMode] ? s.reminderMode : 'daily';

  return {
    title: 'Account', tab: 'account',
    html: `<header class="page-head"><h1 id="page-title" tabindex="-1">Account</h1>
      <p class="lede">Signed in as ${esc(ctx.user.email || p.email)}${providerOf(ctx.user) === 'google.com' ? ' with Google' : ''}.</p></header>

    <section class="panel" aria-labelledby="me-h"><h2 id="me-h">You</h2>
      <form class="form" data-form="profile" novalidate>
        ${field({ id: 'pname', label: 'Your name', value: p.name, autocomplete: 'name', hint: 'Used to sign your email drafts.' })}
        <div class="form-actions"><button type="submit" class="btn btn-primary">Save name</button></div>
      </form></section>

    <section class="panel settings" aria-labelledby="rem-h"><h2 id="rem-h">Reminders</h2>
      <form class="form" data-form="reminders" novalidate>
        <fieldset class="settings-group"><legend>When should we nudge you?</legend>
        ${Object.entries(MODES).map(([k, m]) => `<label class="radio"><input type="radio" name="reminderMode" value="${k}"${mode === k ? ' checked' : ''}>
          <span><strong>${esc(m.label)}</strong><span class="muted">${esc(m.hint)}</span></span></label>`).join('')}
        </fieldset>
        ${native ? select({ id: 'reminderHour', label: 'Time of day', value: s.reminderHour ?? 9, options: hours }) : ''}
        <p class="hint">${esc(permNote)}</p>

        <fieldset class="settings-group"><legend>Reminders to your recommenders</legend>
          <p class="hint settings-lede">By default we suggest one friendly reminder ${REMIND.main} days before the deadline and a short last one ${REMIND.final} days before, only if the letter isn’t in. Never more than ${REMIND.max}.</p>
          <label class="check check-rich"><input type="checkbox" name="earlyCheckIn" id="earlyCheckIn" aria-describedby="earlyCheckIn-hint"${s.earlyCheckIn ? ' checked' : ''}>
            <span><strong>Add an early check-in ${REMIND.early} days before</strong>
            <span class="muted" id="earlyCheckIn-hint">Only for letters you asked for at least ${esc(WEEKS(LEAD.earlyCheckInMin))} ahead. It counts toward the limit, so it replaces the last reminder.</span></span></label>
