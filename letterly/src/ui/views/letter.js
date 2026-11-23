// One request: what to do now, why, where it stands, and its history. Plus the add/edit form.
import { esc, fmtDay, fmtDate, recName, relDays, addDays, shortName, isValidDate } from '../../lib/util.js';
import { evaluate, replacementFor, responsiveness, STATUS, STATUS_ORDER, STEPS } from '../../lib/engine.js';
import { icon, statusChip, riskChip, field, select } from '../components.js';
import { findRequest, findRecommender, findApplication } from '../../services/data.js';
import { actionLink, backupLink, remindersNote, portalHref } from './today.js';
import { notFound } from './states.js';

const BACK_HUB = `<a class="back" href="#/">${icon('back')}Back to My requests</a>`;
const PORTAL_TIP = 'Add them in the application portal only after they say yes. Most portals email them as soon as you do.';

/** Who wrote a factor's rule: research, or our own estimate. */
function factorSource(f) {
  if (!f.ref) return '';
  if (f.ref === 'assumption') return '<span class="f-src">Our own estimate</span>';
  return '<span class="f-src">Based on advising guidance</span>';
}

function lastHistoryDate(req) {
  const h = (req.history || []).filter((x) => x && isValidDate(x.on));
  return h.length ? h[h.length - 1].on : '';
}

export function letterView(ctx, id) {
  const req = findRequest(id);
  if (!req) return notFound('That request was deleted, or the link is out of date.');
  const rec = findRecommender(req.recommenderId);
  const app = findApplication(req.applicationId);
  if (!rec || !app) return notFound('This request’s recommender or program was removed.');
  const prefs = ctx.profile?.settings || {};
  const resp = responsiveness(ctx.data.requests, req.recommenderId, ctx.today);
  const data = ctx.data || {};
  const replacedBy = req.status === 'declined' ? replacementFor(req, data.requests || [], data.recommenders || [], app) : null;
  const item = evaluate(req, { today: ctx.today, rec, app, resp, prefs, replacedBy });
  const done = item.level.key === 'done';
  const fu = (req.followUps || []).filter((x) => x && isValidDate(x.on));
  const who = shortName(rec) || 'them';
  const portal = portalHref(app.portalUrl);

  let h = `${BACK_HUB}
  <header class="page-head">
    <h1 id="page-title" tabindex="-1">${esc(recName(rec))}</h1>
    <p class="lede"><span class="prog-name">${esc(app.program)}</span>, ${esc(app.university)}</p>
    <div class="chips">${statusChip(req.status)}${done ? '' : riskChip(item.level)}
      ${item.snoozed ? `<span class="chip chip-quiet">Snoozed until ${esc(fmtDay(req.snoozedUntil))}</span>` : ''}
      ${item.dismissed ? '<span class="chip chip-quiet">Suggestion hidden</span>' : ''}</div>
  </header>`;

  const notes = [];
  if (fu.length) notes.push(`Last follow-up: ${fmtDay(fu[fu.length - 1].on)}${fu.length > 1 ? ` (${fu.length} so far)` : ''}.`);
  const rem = remindersNote(item);
  if (rem) notes.push(rem);

  h += `<section class="advice lv-${item.level.key}${item.needsYou ? ' is-due' : ''}" aria-labelledby="adv-h">
    ${item.needsYou && item.level.key === 'urgent' ? '<div class="airmail" aria-hidden="true"></div>' : ''}
    <div class="advice-inner">
    <h2 id="adv-h">${esc(done ? 'All done' : item.action.label)}</h2>
    <p class="advice-reason">${esc(item.reason)}</p>
    ${notes.map((n) => `<p class="muted">${esc(n)}</p>`).join('')}
    ${item.action.type === 'backup' ? `<p class="advice-tip">A short visit to ${esc(who)}’s office hours often gets an answer faster than another email. If the deadline is close, ask a second person now so you’re covered either way.</p>` : ''}
    <div class="row-actions">`;
  const thanksLink = (cls) => `<a class="btn ${cls}" href="#/letter/${id}/draft?kind=thanks">${icon('mail')}Write a thank-you</a>`;
  if (done) {
    h += item.action.kind === 'outcome'
      ? `<a class="btn btn-secondary" href="#/letter/${id}/draft?kind=outcome">${icon('mail')}Tell them how it went</a>`
      : thanksLink('btn-primary');
  } else if (item.needsYou) h += actionLink(item, 'btn btn-primary', { onDetail: true }) + backupLink(item);
  else if (req.status === 'declined') h += thanksLink('btn-secondary');
  else if (item.noDeadline) h += `<a class="btn btn-primary" href="#/programs/${app.id}/edit">Add the deadline</a>`;
  else h += `<a class="btn btn-secondary" href="#/letter/${id}/draft">${icon('mail')}Write an email anyway</a>`;
  if (!done && item.quiet) h += `<button type="button" class="btn btn-quiet" data-action="unsnooze" data-id="${id}">Show this suggestion again</button>`;
  h += '</div>';
  if (!done && !item.quiet && item.action.due) {
    h += `<div class="snooze" role="group" aria-label="Not now">
      <span class="snooze-lbl">Not now:</span>
      <button type="button" class="btn btn-quiet btn-small" data-action="snooze" data-id="${id}" data-days="1">Tomorrow</button>
      <button type="button" class="btn btn-quiet btn-small" data-action="snooze" data-id="${id}" data-days="3">In 3 days</button>
      <button type="button" class="btn btn-quiet btn-small" data-action="snooze" data-id="${id}" data-days="7">Next week</button>
      <button type="button" class="btn btn-quiet btn-small" data-action="dismiss" data-id="${id}">Hide this suggestion</button></div>`;
  }
  h += '</div></section>';

  if (!done) {
    h += `<details class="why" id="why"${location.hash.includes('why') ? ' open' : ''}><summary>Why this suggestion?</summary>
      <table class="factors"><caption class="sr-only">Risk score ${item.score} of 100</caption>
      <thead><tr><th scope="col">What we looked at</th><th scope="col" class="num">Points</th></tr></thead><tbody>
      ${item.factors.map((f) => `<tr><th scope="row">${esc(f.label)}<span class="f-detail">${esc(f.detail)}</span>${factorSource(f)}</th><td class="num">+${f.pts}</td></tr>`).join('')}
      </tbody><tfoot><tr><th scope="row">Risk score</th><td class="num">${item.score}/100</td></tr></tfoot></table>
      <p class="muted">The day estimates are rules of thumb, not facts about ${esc(who)}. <a href="#/how">How suggestions work</a></p></details>`;
  }

  const stepIdx = STEPS.indexOf(req.status);
  const updated = lastHistoryDate(req);
  h += `<section aria-labelledby="st-h"><h2 id="st-h">Where it stands</h2>
    <p class="hint">Select the step you’ve reached. It counts from today; use Edit request to change an earlier date.</p>
    <ol class="stepper${req.status === 'declined' ? ' is-declined' : ''}">
      ${STEPS.map((s, i) => `<li class="${i < stepIdx ? 'past' : ''}${i === stepIdx ? ' now' : ''}">
        <button type="button" data-action="set-status" data-id="${id}" data-status="${s}"${i === stepIdx ? ' aria-current="step"' : ''}>
          <span class="step-dot">${icon(s)}</span><span class="step-lbl">${esc(STATUS[s].label)}</span></button></li>`).join('')}
    </ol>
    <button type="button" class="btn btn-quiet btn-small decline-btn" data-action="set-status" data-id="${id}" data-status="declined"${req.status === 'declined' ? ' aria-current="step"' : ''}>${icon('declined')}${req.status === 'declined' ? 'Marked as “can’t write”' : 'They can’t write it'}</button>
    ${updated ? `<p class="source-line">Updated by you on ${esc(fmtDay(updated))}.${req.status === 'agreed' || req.status === 'submitted' ? ' Letterly can’t see portals, so check there to be sure it arrived.' : ''}</p>` : ''}
    ${req.status === 'not_asked' || req.status === 'asked' || req.status === 'reminded' ? `<p class="source-line">${esc(PORTAL_TIP)}</p>` : ''}
  </section>`;

  const deadlineText = item.noDeadline
    ? `Not set yet. <a href="#/programs/${app.id}/edit">Add it to the program</a>`
    : `${esc(fmtDate(app.deadline))} (${esc(relDays(item.daysLeft))})`;
  h += `<section aria-labelledby="who-h"><h2 id="who-h">Details</h2><dl class="facts">
    <dt>Recommender</dt><dd><a href="#/people/${rec.id}">${esc(recName(rec))}</a>${rec.relationship ? `, ${esc(rec.relationship)}` : ''}</dd>
