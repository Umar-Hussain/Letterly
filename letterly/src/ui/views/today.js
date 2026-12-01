// "My requests": the hub. Overall progress first, then the one request most at risk, then every
// request laid out along the calendar so deadlines, not a flat list, drive what you see.
import { esc, dayOfMonth, monthShort, fmtDay, firstName, recName, diffDays, isValidDate, plural, relDays } from '../../lib/util.js';
import { rankAll, nudges, STATUS } from '../../lib/engine.js';
import { icon, riskChip } from '../components.js';

export const todayState = { onlyMine: false };

const prefsOf = (ctx) => ctx?.profile?.settings || {};

function greeting(name) {
  const h = new Date().getHours();
  const part = h < 5 ? 'Hello' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const n = firstName(name);
  return n ? `${part}, ${n}.` : `${part}.`;
}

function summary(needs) {
  if (!needs) return 'Nothing needs you today. We’ll tell you when it’s time.';
  if (needs === 1) return 'One request needs you today. Everything else can wait.';
  return `${needs} requests need you today. Start at the top.`;
}

/** A safe external link for a portal URL: http(s) only; a bare domain gets https://. */
export function portalHref(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ''; // another scheme (javascript:, mailto: …): don't link
  return `https://${u}`;
}

/** The main button for one request. Labels say what happens next.
 *  opts.onDetail: true when shown on the request's own page, so it never links to itself. */
export function actionLink(item, cls = 'btn btn-primary', opts = {}) {
  const id = item.req.id;
  const t = item.action.type;
  const kind = item.action.kind;
  const newReq = `#/letter/new?app=${encodeURIComponent(item.req.applicationId)}`;
  let label = '';
  if (t === 'ask' && item.action.due) label = 'Write the request email';
  else if (t === 'follow_up') label = 'Write a follow-up';
  else if (t === 'remind_materials') label = kind === 'late' ? 'Write a follow-up' : 'Write a reminder';
  if (label) return `<a class="${cls}" href="#/letter/${id}/draft">${icon('mail')}${label}</a>`;
  if (t === 'replace' || t === 'backup') return `<a class="${cls}" href="${newReq}">${icon('plus')}Ask someone else</a>`;
  if (t === 'contact_program') {
    const href = portalHref(item.app?.portalUrl);
    if (href) return `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">Open the application portal<span class="sr-only"> (opens in a new tab)</span></a>`;
    if (item.app?.id) return `<a class="${cls}" href="#/programs/${item.app.id}/edit">Add the program’s portal link</a>`;
  }
  if (opts.onDetail) return `<a class="${cls}" href="#/letter/${id}/draft">${icon('mail')}Write an email</a>`;
  return `<a class="${cls}" href="#/letter/${id}">Open request</a>`;
}

/** Secondary way forward next to the main button: one more nudge when the advice is a backup,
 *  or a thank-you when they can't write it. */
export function backupLink(item, cls = 'btn btn-secondary') {
  if (item.action.type === 'backup') return `<a class="${cls}" href="#/letter/${item.req.id}/draft?kind=second">${icon('mail')}Write one more follow-up</a>`;
  if (item.action.type === 'replace') return `<a class="${cls}" href="#/letter/${item.req.id}/draft?kind=thanks">${icon('mail')}Write a thank-you</a>`;
  return '';
}

function lastFollowUp(req) {
  const f = (req.followUps || []).filter((x) => x && isValidDate(x.on));
  return f.length ? f[f.length - 1].on : '';
}

/** "1 reminder left" style note for requests where they've said yes. */
export function remindersNote(item) {
  if (item.status !== 'agreed' || item.remindersLeft === undefined || item.noDeadline) return '';
  const cap = (item.remindersSent || 0) + item.remindersLeft;
  if (!item.remindersLeft) return cap === 1 ? 'You’ve sent the one reminder we suggest.' : `You’ve sent all ${cap} reminders we suggest.`;
  return `${plural(item.remindersLeft, 'reminder')} left before the deadline.`;
}

/** One compact card: who, which university, and when. Everything else is on the request's own page. */
function row(item) {
  const r = item.req;
  const when = item.noDeadline
    ? '<span class="tl-whend">No date</span>'
    : `<span class="tl-whend">${dayOfMonth(item.app.deadline)} ${monthShort(item.app.deadline)}</span>${item.level.key !== 'done' ? `<span class="tl-rel">${esc(relDays(item.daysLeft))}</span>` : ''}`;
  const sr = [
    item.noDeadline ? 'no deadline set yet' : `deadline ${fmtDay(item.app.deadline)}`,
    STATUS[item.status]?.label,
    item.level.key !== 'done' ? item.level.label : '',
    item.needsYou ? 'needs you today' : '',
  ].filter(Boolean).join(', ');
  return `<li class="tl-row tl-card lv-${item.level.key}${item.needsYou ? ' is-due' : ''}">
    <div class="tl-node" aria-hidden="true">${icon(item.level.key)}</div>
    <div class="tl-body">
      <h4 class="tl-title"><a href="#/letter/${r.id}">${esc(recName(item.rec))}<span class="sr-only">, ${esc(item.app.university)}, ${esc(sr)}</span></a></h4>
      <p class="tl-prog" aria-hidden="true">${esc(item.app.university)}</p>
    </div>
    <div class="tl-when" aria-hidden="true">${when}</div>
  </li>`;
}

function bucketOf(item) {
  if (item.level.key === 'done') return 'done';
  if (item.noDeadline) return 'nodate';
  if (item.daysLeft < 0) return 'past';
  if (item.daysLeft <= 7) return 'week';
  if (item.daysLeft <= 21) return 'soon';
  return 'later';
}
const BUCKETS = [
  ['past', 'Past the deadline'],
  ['week', 'Due this week'],
  ['soon', 'Due in the next three weeks'],
  ['later', 'Further out'],
  ['nodate', 'No deadline yet'],
];

/** "1 of 8 letters in. Next deadline Wed 2 Dec." plus a meter. Declined requests don't count. */
function progress(ranked, today) {
  const counted = ranked.filter((i) => i.status !== 'declined');
  if (!counted.length) return '';
  const inCount = counted.filter((i) => i.status === 'submitted').length;
  const total = counted.length;
  const next = ranked
    .filter((i) => i.level.key !== 'done' && !i.noDeadline && diffDays(i.app.deadline, today) >= 0)
    .map((i) => i.app.deadline)
    .sort()[0];
  const pct = Math.round((inCount / total) * 100);
  return `<div class="hub-progress">
    <p class="hub-progress-text">${inCount} of ${plural(total, 'letter')} in.${next ? ` Next deadline ${esc(fmtDay(next))}.` : ''}</p>
    <div class="meter hub-meter" role="img" aria-label="${inCount} of ${plural(total, 'letter')} submitted"><span style="width:${pct}%"></span></div>
  </div>`;
}

function mostAtRisk(top) {
  const fu = lastFollowUp(top.req);
  const meta = [fu ? `Followed up ${fmtDay(fu)}.` : '', remindersNote(top)].filter(Boolean);
  return `<section class="next-up lv-${top.level.key}" aria-labelledby="next-h">
    <div class="airmail" aria-hidden="true"></div>
    <div class="next-inner">
      <div class="next-head"><h2 id="next-h" class="next-label">Most at risk</h2>${riskChip(top.level)}</div>
      <p class="next-who"><a href="#/letter/${top.req.id}">${esc(recName(top.rec))}</a></p>
      <p class="next-prog"><span class="prog-name">${esc(top.app.program)}</span>, ${esc(top.app.university)}</p>
      <p class="next-reason">${esc(top.reason)}</p>
      ${meta.length ? `<p class="next-meta">${meta.map(esc).join(' ')}</p>` : ''}
      <div class="next-actions">${actionLink(top)}${backupLink(top)}
        <button type="button" class="btn btn-quiet" data-action="snooze" data-id="${top.req.id}" data-days="2">Remind me later</button>
        <a class="next-why" href="#/letter/${top.req.id}?why">Why this one?</a></div>
    </div>
  </section>`;
}

function nextCheckText(active, today) {
  const dates = active.map((i) => i.nextCheck).filter((d) => d && isValidDate(d) && diffDays(d, today) >= 0).sort();
  return dates.length ? fmtDay(dates[0]) : '';
}

export function todayView(ctx) {
  const { data, profile, today } = ctx;
  const hello = greeting(profile?.name);
  const head = (lede, extra = '') => `<header class="page-head hub-head">
      <h1 id="page-title" tabindex="-1">My requests</h1>
      <p class="lede">${lede}</p>${extra}</header>`;

  if (!data.recommenders.length && !data.requests.length) {
    return {
      title: 'My requests',
      html: `${head(esc(`${hello} Let’s get your recommendation letters in order.`))}
      <section class="empty-hero">
        <div class="empty-art" aria-hidden="true"><div class="envelope small"><div class="envelope-flap"></div></div></div>
        <div>
          <h2>Start with the people writing for you</h2>
          <p>Add a professor or supervisor you plan to ask. Then add your programs, and Letterly will tell you who to follow up with and when, with a reason you can see.</p>
          <a class="btn btn-primary" href="#/people/new">${icon('plus')}Add your first recommender</a>
        </div>
      </section>`,
    };
  }

  const ranked = rankAll(data, today, prefsOf(ctx));
  if (!ranked.length) {
    return {
      title: 'My requests',
      html: `${head(esc(`${hello} You’ve added your recommenders. One step to go.`))}
      <section class="empty-hero">
        <div class="empty-art" aria-hidden="true"><div class="envelope small"><div class="envelope-flap"></div></div></div>
        <div>
          <h2>Connect a recommender to a program</h2>
          <p>A request is one person writing for one program. Add it, say whether you’ve asked yet, and your timeline starts here.</p>
          <a class="btn btn-primary" href="#/letter/new">${icon('plus')}Add a request</a>
        </div>
      </section>`,
    };
  }

  const need = nudges(ranked);
  const active = ranked.filter((i) => i.level.key !== 'done');
  const done = ranked.filter((i) => i.level.key === 'done');
  const allIn = !active.length;
  const top = need[0];

  const lede = allIn ? `${hello} Every letter is in. That’s the hard part done.` : `${hello} ${summary(need.length)}`;
  let html = head(esc(lede), progress(ranked, today));
  html += mailCards(ctx);

  if (top) {
    html += mostAtRisk(top);
  } else if (allIn) {
    html += `<section class="calm" aria-label="All letters in"><p>${icon('done')}<span>Thank each recommender, and tell them how it went once you hear back.</span></p></section>`;
  } else {
    const next = nextCheckText(active, today);
    html += `<section class="calm" aria-label="All clear"><p>${icon('done')}<span>You’re on top of everything.${next ? ` Next check-in: ${esc(next)}.` : ''}</span></p></section>`;
  }


  const shown = todayState.onlyMine ? ranked.filter((i) => i.needsYou) : ranked;
  html += `<section class="timeline-wrap" aria-labelledby="tl-h">
    <div class="tl-head"><h2 id="tl-h">Your deadlines</h2>
      ${allIn ? '' : `<label class="switch"><input type="checkbox" data-action="only-mine" ${todayState.onlyMine ? 'checked' : ''}><span class="switch-ui" aria-hidden="true"></span>Only what needs me</label>`}</div>`;
  for (const [key, label] of BUCKETS) {
    const items = shown.filter((i) => bucketOf(i) === key).sort((a, b) => a.daysLeft - b.daysLeft || b.score - a.score);
    if (!items.length) continue;
    html += `<h3 class="tl-group">${label} <span class="count">${items.length}</span></h3><ol class="timeline">${items.map(row).join('')}</ol>`;
  }
  if (todayState.onlyMine && !need.length && !allIn) {
    html += '<p class="muted pad">Nothing needs you right now. Turn off “Only what needs me” to see every request.</p>';
  }
  if (done.length && (!todayState.onlyMine || allIn)) {
    html += `<details class="tl-done"${allIn ? ' open' : ''}><summary>Letters in <span class="count">${done.length}</span></summary><ol class="timeline">${done.map(row).join('')}</ol></details>`;
  }
  html += `<a class="btn btn-secondary add-letter" href="#/letter/new">${icon('plus')}Add a request</a></section>`;
  return { title: 'My requests', html };
}

/* ---------- "From your email": things Gmail found that need one tap ---------- */
function mailCards(ctx) {
  const items = ctx.mail?.review || [];
  if (!items.length) return '';
  const recs = new Map(ctx.data.recommenders.map((r) => [r.id, r]));
  const apps = new Map(ctx.data.applications.map((a) => [a.id, a]));
  const reqs = new Map(ctx.data.requests.map((r) => [r.id, r]));
  const where = (rid) => apps.get(reqs.get(rid)?.applicationId)?.university || 'this request';
  const btn = (key, choice, label, quiet, primary) => `<button type="button" class="btn ${quiet ? 'btn-quiet' : primary ? 'btn-primary' : 'btn-secondary'} btn-small" data-action="mail-resolve" data-key="${esc(key)}" data-choice="${esc(choice)}">${esc(label)}</button>`;

  const cards = items.slice(0, 3).map((it) => {
    const who = recs.get(it.recId) ? recName(recs.get(it.recId)) : 'Your recommender';
    const n = it.requestIds.length;
    if (it.type === 'replied') {
      const s = it.suggest;
      const guess = { agreed: 'they said yes', declined: 'they can’t write it', submitted: 'they say the letter is submitted', question: 'they’re asking a question' }[s?.choice];
      const pick = (choice, label) => btn(it.key, choice, label, false, s?.choice === choice);
      return `<section class="mail-card" aria-label="${esc(who)} replied">
        <p class="mail-kicker">${icon('asked')}From your email</p>
        <h2>${esc(who)} replied on ${esc(fmtDay(it.on))}</h2>
        ${it.snippet ? `<p class="mail-snip">“${esc(it.snippet)}”</p>` : ''}
        ${guess ? `<p class="mail-guess"><strong>Letterly’s guess: ${esc(guess)}.</strong>${s.evidence ? ` “${esc(s.evidence)}”` : ''}${s.scoped ? ' It seems to be about some of your programs only, so check before confirming.' : ''}</p>` : ''}
        <p>${guess ? 'Is that right?' : `What did they say${n > 1 ? ` about your ${n} letters` : ''}?`}</p>
        <div class="mail-actions">${pick('agreed', 'They said yes')}${pick('declined', 'Can’t write it')}${s?.choice === 'submitted' ? pick('submitted', 'Letter is submitted') : ''}${pick('question', 'A question')}${btn(it.key, 'none', 'Not about a letter', true)}</div>
      </section>`;
    }
    return `<section class="mail-card" aria-label="Which request was this for?">
      <p class="mail-kicker">${icon('asked')}From your email</p>
      <h2>You emailed ${esc(who)} on ${esc(fmtDay(it.on))}</h2>
      ${it.subject ? `<p class="mail-snip">“${esc(it.subject)}”</p>` : ''}
      <p>Was this your request for a letter? Pick the program it was for.</p>
      <div class="mail-actions">${it.requestIds.map((rid) => btn(it.key, rid, where(rid))).join('')}${n > 1 ? btn(it.key, 'all', 'All of them') : ''}${btn(it.key, 'none', 'Not a request', true)}</div>
    </section>`;
  });
  const more = items.length > 3 ? `<p class="muted mail-more">${items.length - 3} more from your email after these.</p>` : '';
  return `<div class="mail-cards">${cards.join('')}${more}</div>`;
}

/** Number of requests that need the student today (tab badge, notifications). */
export const countNeeds = (data, today, prefs) => nudges(rankAll(data, today, prefs || data?.profile?.settings || {})).length;
