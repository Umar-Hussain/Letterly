// Account: name, reminders, appearance, export, sign out, delete account. Plus "How suggestions work".
import { esc, plural } from '../../lib/util.js';
import { RULES, LEVELS, LEAD, NEED, REMIND, PORTAL_REMINDER_DAYS } from '../../lib/engine.js';
import { icon, field, select } from '../components.js';
import { resolveTheme } from '../../lib/theme.js';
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


/** Email sync (Android only): what it does, what it never does, and the controls. */
function mailPanel(ctx, native) {
  const m = ctx.mail || { on: false, status: 'off' };
  const lead = '<p class="hint settings-lede">Connect Gmail and Letterly notices when you email a recommender and understands their reply, so you don’t have to type it in. You still write and send every email yourself.</p>';
  const promises = `<ul class="mail-promises">
      <li>Only looks at emails to or from the people on your recommender list.</li>
      <li>Reads a reply’s text on your phone to tell whether they said yes, said no, or already submitted. Nothing is sent to any server or AI service.</li>
      <li>When it’s very sure, it updates the request and shows you the sentence it used, with an Undo. When it isn’t, it asks you.</li>
      <li>Never sends, deletes or changes anything in your mailbox, and never opens attachments.</li>
    </ul>`;
  if (!native) {
    return `<section class="panel" aria-labelledby="mail-h"><h2 id="mail-h">Email sync</h2>${lead}<p class="hint">Email sync is available in the Letterly Android app.</p></section>`;
  }
  let body;
  if (!m.on) {
    body = `${promises}<div class="form-actions"><button type="button" class="btn btn-primary" data-action="mail-connect"${m.status === 'checking' ? ' disabled' : ''}>Connect Gmail</button></div>
      ${m.note ? `<p class="err" role="alert">${esc(m.note)}</p>` : ''}`;
  } else {
    const when = m.last ? `Last checked ${new Date(m.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : 'Not checked yet.';
    const state = m.status === 'checking' ? 'Checking your email…'
      : m.status === 'needs-consent' ? 'Google needs you to approve access again.'
        : m.status === 'error' ? esc(m.note || 'Couldn’t reach Gmail just now.') : `Connected. ${when}`;
    body = `<p class="mail-state" role="status">${icon(m.status === 'ok' || m.status === 'idle' ? 'done' : 'asked')}<span>${state}</span></p>
      ${promises}
      <div class="form-actions">
        <button type="button" class="btn btn-primary" data-action="mail-sync"${m.status === 'checking' ? ' disabled' : ''}>${m.status === 'needs-consent' ? 'Approve again' : 'Check now'}</button>
        <button type="button" class="btn btn-quiet" data-action="mail-disconnect">Turn off</button>
      </div>
      <p class="hint">To remove Letterly’s access completely, open your Google Account → Security → Third-party apps with account access.</p>`;
  }
  return `<section class="panel" aria-labelledby="mail-h"><h2 id="mail-h" tabindex="-1">Email sync</h2>${lead}${body}</section>`;
}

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


    ${mailPanel(ctx, native)}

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
          <label class="check check-rich"><input type="checkbox" name="strict" id="strict" aria-describedby="strict-hint"${s.strict ? ' checked' : ''}>
            <span><strong>Keep it to one reminder per letter</strong>
            <span class="muted" id="strict-hint">Some advisers suggest a single reminder. We’ll skip the short last one, and if you also chose the early check-in, that becomes your one reminder.</span></span></label>
        </fieldset>

        <div class="form-actions"><button type="submit" class="btn btn-primary">Save reminders</button>
        ${native && perm !== 'granted' && perm !== 'denied' ? '<button type="button" class="btn btn-secondary" data-action="allow-notifications">Allow notifications</button>' : ''}</div>
      </form></section>

    <section class="panel" aria-labelledby="look-h"><h2 id="look-h">Appearance</h2>
      <div class="segmented" role="group" aria-labelledby="look-h">
        ${[['system', 'Match device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) =>
          `<button type="button" aria-pressed="${resolveTheme(s.theme) === v}" data-action="theme" data-theme="${v}">${l}</button>`).join('')}
      </div></section>

    <section class="panel" aria-labelledby="tour-h"><h2 id="tour-h">Guided tour</h2>
      <p>A one-minute walk through My requests, Recommenders, Programs and Account.</p>
      <button type="button" class="btn btn-secondary" data-action="start-tour">Take the tour</button></section>

    <section class="panel" aria-labelledby="data-h"><h2 id="data-h">Your data</h2>
      <p>Download everything you’ve saved, as a file you can keep or open in any text editor.</p>
      <div class="settings-actions">
        <button type="button" class="btn btn-secondary" data-action="export">Download my data</button>
        <a class="btn btn-quiet" href="#/how">How suggestions work</a>
      </div></section>

    <div class="row-actions"><button type="button" class="btn btn-secondary" data-action="signout">Sign out</button></div>

    <section class="panel danger-zone" aria-labelledby="del-h"><h2 id="del-h">Delete account</h2>
      <p>This permanently erases your account and every request, recommender and program in it. It can’t be undone, so download your data first if you might want it.</p>
      <button type="button" class="btn btn-danger" data-action="delete-account">Delete my account</button></section>`,
  };
}

export function howView() {
  const levels = LEVELS.map((l) => esc(l.label)).join(', ');
  return {
    title: 'How suggestions work', tab: 'account',
    html: `<a class="back" href="#/account">${icon('back')}Back to Account</a>
    <header class="page-head"><h1 id="page-title" tabindex="-1">How suggestions work</h1>
    <p class="lede">No black box. Every suggestion comes from a few simple rules taken from university advice on asking for letters, and each request shows its own working under “Why this suggestion?”.</p></header>
    <section class="prose how">
      <h2>The timing rules</h2>
      <ol class="rule-list">
        ${RULES.map((r) => `<li><span class="rule-text">${esc(r.text)}</span>${sourceLine(r.ref)}</li>`).join('')}
      </ol>

      <h2>What makes a request rise to the top</h2>
      <ul>
        <li><strong>The deadline.</strong> We compare the days left with the notice a letter needs: about ${esc(WEEKS(NEED.not_asked))} if you haven’t asked yet, at least ${esc(WEEKS(NEED.asked))} once you have, and about ${esc(WEEKS(NEED.agreed))} once they’ve said yes (our estimate). With a week or less left and no yes, a request is marked Urgent. Within a risk level, the sooner deadline comes first.</li>
        <li><strong>Silence.</strong> The longer since your last message without a reply, the higher it goes.</li>
        <li><strong>Their habits.</strong> If someone usually takes a while to reply, their request moves up a little. It never makes us suggest writing sooner. We learn this only from your own requests.</li>
        <li><strong>A no.</strong> If someone can’t write, finding a replacement moves up quickly.</li>
      </ul>
      <p>Together these give each request a risk level: ${levels}.</p>

      <h2>Your choices</h2>
      <ul>
        <li>In Account, you can add an early check-in ${REMIND.early} days before the deadline, or keep it to one reminder per letter. Both still respect the limit above.</li>
        <li>Phone notifications come at most once a day, on the day something starts needing you, at the time you pick.</li>
        <li>If a program’s portal already emails your recommender (Interfolio does, ${esc(PORTAL_REMINDER_DAYS.map((n) => plural(n, 'day')).join(' and '))} before), we move our reminder so they don’t get two on the same day.</li>
        <li>You can snooze or hide any suggestion. A hidden one comes back only if the request’s status changes.</li>
      </ul>

      <h2>What we can’t see</h2>
      <p>Letterly doesn’t read your inbox or the application portals. It works from what you tell it, so a quick status update after each reply keeps the advice right.</p>
    </section>`,
  };
}
