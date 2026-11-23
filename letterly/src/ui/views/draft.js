// Email draft: a polite first version the student edits, copies and sends from their own mail app.
// The starting kind follows the engine's suggestion for this request (action.kind), so a
// "short last reminder" or "after the deadline" suggestion opens the matching draft.
import { esc, recName, todayISO } from '../../lib/util.js';
import { KINDS, TONES, buildEmail, defaultKind, mailto } from '../../lib/emails.js';
import { evaluate, responsiveness, REMIND } from '../../lib/engine.js';
import { icon, select } from '../components.js';
import { findRequest, findRecommender, findApplication } from '../../services/data.js';
import { prefsFrom } from '../../services/reminders.js';
import { notFound } from './states.js';

// Kinds that write to the recommender again about a letter that isn't in yet.
const CHASING = new Set(['check_in', 'second', 'materials', 'final', 'late']);

/** The engine's view of this one request, with the student's own preferences. */
function evaluated(ctx, req, rec, app) {
  const today = ctx.today || todayISO();
  const all = ctx.data?.requests || [req];
  try {
    return evaluate(req, { today, rec, app, resp: responsiveness(all, req.recommenderId, today), prefs: prefsFrom(ctx.profile?.settings) });
  } catch {
    return null; // the draft still works from the status alone
  }
}

/** A gentle warning when another follow-up would go past what advisers recommend [2.5], [2.6]. */
function tooManyNote(req, kind, strict) {
  if (!['asked', 'reminded', 'agreed'].includes(req.status) || !CHASING.has(kind)) return '';
  const sent = (req.followUps || []).length;
  const cap = strict ? REMIND.strictMax : REMIND.max;
  if (sent < cap) return '';
  const next = sent + 1;
  const why = strict
    ? 'You chose one reminder per letter in Account'
    : `Most advisers suggest no more than ${cap === 2 ? 'two' : cap}`;
  return `<p class="note draft-note" role="note">This would be follow-up ${next}. ${esc(why)}, so an office-hours visit or a backup recommender may work better.</p>`;
}

export function draftView(ctx, id, params = {}) {
  const req = findRequest(id);
  const rec = req && findRecommender(req.recommenderId);
  const app = req && findApplication(req.applicationId);
  if (!req || !rec || !app) return notFound('That request was deleted, or the link is out of date.');
  const item = evaluated(ctx, req, rec, app);
  // A link such as "Write a thank-you" can ask for a specific kind (?kind=thanks).
  const kind = KINDS[params.kind] ? params.kind : defaultKind(req.status, item);
  const strict = !!ctx.profile?.settings?.strict;
  const d = buildEmail({ kind, tone: 'warm', student: ctx.profile, rec, app, req, mentionDeadline: true, offerMaterials: true, easyOut: true, today: ctx.today });
  const name = recName(rec);
  const suggested = item?.action?.label && item.action.due
    ? `<p class="hint draft-suggested">Suggested now: <strong>${esc(item.action.label)}</strong>. You can pick a different kind of email below.</p>`
    : '';

  return {
    title: `Write to ${name}`,
    tab: 'today',
    html: `<a class="back" href="#/letter/${esc(id)}">${icon('back')}Back to the request</a>
    <header class="page-head"><h1 id="page-title" tabindex="-1">Write to ${esc(name)}</h1>
    <p class="lede">Here’s a kind first draft. Make it sound like you, then send it from your own email.</p>
    <p class="muted">A follow-up is a short, polite check-in when someone hasn’t replied yet.</p></header>
    ${ctx.profile?.name ? '' : `<p class="note">Add your name in <a href="#/account">Account</a> and we’ll sign your drafts for you.</p>`}
    ${tooManyNote(req, kind, strict)}
    <form class="form draft" id="draft-form" data-form="draft" data-id="${esc(id)}" novalidate>
      ${suggested}
      <div class="draft-opts">
        ${select({ id: 'kind', label: 'What you’re writing', value: kind, options: Object.entries(KINDS).map(([value, label]) => ({ value, label })) })}
        ${select({ id: 'tone', label: 'Tone', value: 'warm', options: Object.entries(TONES).map(([value, label]) => ({ value, label })) })}
      </div>
      <fieldset class="checks"><legend class="sr-only">Include in the email</legend>
        <label class="check"><input type="checkbox" id="mentionDeadline" checked><span>Mention the deadline</span></label>
        <label class="check"><input type="checkbox" id="offerMaterials" checked><span>Offer to resend my materials</span></label>
        <label class="check"><input type="checkbox" id="easyOut" checked><span>Make it easy to say no</span></label>
      </fieldset>
      <div class="field"><label for="subject">Subject</label><input id="subject" type="text" value="${esc(d.subject)}" autocomplete="off"></div>
      <div class="field"><label for="body">Message</label><textarea id="body" rows="13">${esc(d.body)}</textarea></div>
      <div class="form-actions">
        <button type="button" class="btn btn-primary" data-action="copy-draft">Copy email</button>
        <a class="btn btn-secondary" id="mailto-link" href="${esc(mailto(rec.email, d.subject, d.body))}">${icon('mail')}Open in mail app</a>
      </div>
      <section class="sent-box" aria-labelledby="sent-h">
        <h2 id="sent-h">Sent it?</h2>
        <p>Log it here and we’ll update the request and work out when to check in next.</p>
        <button type="button" class="btn btn-secondary" data-action="log-sent" data-id="${esc(id)}">I sent it, log it</button>
      </section>
    </form>`,
  };
}
