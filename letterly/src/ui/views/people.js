// Recommenders and programs: lists, a person page, and their forms.
import { esc, recName, fmtDay, diffDays, relDays, addDays, shortName, isValidDate } from '../../lib/util.js';
import { responsiveness, STATUS } from '../../lib/engine.js';
import { icon, statusChip, field, select } from '../components.js';
import { findRecommender, findApplication } from '../../services/data.js';
import { TITLES } from './letter.js';
import { notFound } from './states.js';

const initials = (r) => String(r.name || '?').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const first = (r) => shortName(r) || recName(r);
const byDeadline = (a, b) => String(isValidDate(a.deadline) ? a.deadline : '9999').localeCompare(String(isValidDate(b.deadline) ? b.deadline : '9999'));

/* ---------- People ---------- */
export function peopleView(ctx) {
  const { data, today } = ctx;
  const head = `<header class="page-head split"><div><h1 id="page-title" tabindex="-1">Recommenders</h1>
    <p class="lede">The people writing for you.</p></div>
    <a class="btn btn-primary" href="#/people/new">${icon('plus')}Add someone</a></header>`;
  if (!data.recommenders.length) {
    return { title: 'Recommenders', tab: 'people', html: `${head}<section class="empty-hero compact"><div>
      <h2>No one here yet</h2><p>Add the professors and supervisors you plan to ask. You only need a name and an email.</p>
      <a class="btn btn-primary" href="#/people/new">${icon('plus')}Add your first recommender</a></div></section>` };
  }
  const list = [...data.recommenders].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  return {
    title: 'Recommenders', tab: 'people',
    html: `${head}<ul class="roster">${list.map((r) => {
      const mine = data.requests.filter((q) => q.recommenderId === r.id);
      const resp = responsiveness(data.requests, r.id, today);
      const counts = mine.reduce((acc, q) => { acc[q.status] = (acc[q.status] || 0) + 1; return acc; }, {});
      const sum = mine.length
        ? Object.entries(counts).filter(([s]) => STATUS[s]).map(([s, n]) => `${n} ${STATUS[s].short.toLowerCase()}`).join(', ')
        : 'No requests yet';
      return `<li><a class="roster-row" href="#/people/${r.id}">
        <span class="mono" aria-hidden="true">${esc(initials(r))}</span>
        <span class="roster-main"><span class="roster-name">${esc(recName(r))}</span>
        <span class="roster-sub">${esc(r.relationship || r.email)}</span></span>
        <span class="roster-side"><span>${esc(sum)}</span><span class="muted">${esc(resp.label)}</span></span></a></li>`;
    }).join('')}</ul>`,
  };
}

export function personView(ctx, id) {
  const r = findRecommender(id);
  if (!r) return notFound('This person was removed.');
  const { data, today } = ctx;
  const mine = data.requests.filter((q) => q.recommenderId === id);
  const resp = responsiveness(data.requests, id, today);
  const rows = mine
    .map((q) => ({ q, a: findApplication(q.applicationId) }))
    .filter((x) => x.a)
    .sort((x, y) => byDeadline(x.a, y.a));
  return {
    title: recName(r), tab: 'people',
    html: `<a class="back" href="#/people">${icon('back')}Back to Recommenders</a>
    <header class="page-head"><h1 id="page-title" tabindex="-1">${esc(recName(r))}</h1>
      <p class="lede">${esc(r.relationship || 'Recommender')}</p>
      <p class="lede-sub"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></p></header>
    <dl class="facts">
      <dt>Replies</dt><dd>${esc(resp.label)}</dd>
      ${r.courses ? `<dt>Courses</dt><dd>${esc(r.courses)}</dd>` : ''}
      ${r.notes ? `<dt>Notes</dt><dd>${esc(r.notes)}</dd>` : ''}
    </dl>
    <section aria-labelledby="pl-h"><h2 id="pl-h">Letters</h2>
    ${rows.length ? `<ul class="plain-list">${rows.map(({ q, a }) => `<li><a href="#/letter/${q.id}">${esc(a.program)}, ${esc(a.university)}</a> ${statusChip(q.status)} <span class="muted">${isValidDate(a.deadline) ? `due ${esc(fmtDay(a.deadline))}` : 'no deadline yet'}</span></li>`).join('')}</ul>`
      : '<p class="muted">No requests yet.</p>'}
    <a class="btn btn-secondary" href="#/letter/new?rec=${encodeURIComponent(id)}">${icon('plus')}Add a request for ${esc(first(r))}</a></section>
    <div class="row-actions page-end"><a class="btn btn-secondary" href="#/people/${id}/edit">Edit details</a>
    <button type="button" class="btn btn-quiet danger-text" data-action="delete-person" data-id="${id}">Remove ${esc(first(r))}</button></div>`,
  };
}

export function personFormView(ctx, id) {
  const r = id ? findRecommender(id) : null;
  if (id && !r) return notFound('This person was removed.');
  const v = r || { name: '', title: 'Dr.', salutation: '', email: '', relationship: '', courses: '', notes: '' };
  const back = r ? `#/people/${id}` : '#/people';
  return {
    title: r ? 'Edit details' : 'Add a recommender', tab: 'people',
    html: `<a class="back" href="${back}">${icon('back')}${r ? `Back to ${esc(recName(r))}` : 'Back to Recommenders'}</a>
    <header class="page-head"><h1 id="page-title" tabindex="-1">${r ? 'Edit details' : 'Add a recommender'}</h1>
    ${r ? '' : '<p class="lede">Just a name and an email to start. You can add the rest later.</p>'}</header>
    <form class="form" data-form="person" data-id="${esc(id || '')}" novalidate>
      <div class="two">${select({ id: 'title', label: 'Title', value: v.title, options: TITLES })}
      ${field({ id: 'name', label: 'Full name', value: v.name, autocomplete: 'off' })}</div>
      ${field({ id: 'email', label: 'Email', type: 'email', inputmode: 'email', value: v.email, spellcheck: false, hint: 'Their university email works best, for example name@university.edu.' })}
      ${field({ id: 'relationship', label: 'How you know them', optional: true, value: v.relationship, hint: 'For example thesis supervisor or course instructor.' })}
      ${field({ id: 'courses', label: 'Courses they taught you', optional: true, value: v.courses, hint: 'Separate with semicolons. The first one can appear in your request email.' })}
      ${field({ id: 'salutation', label: 'How you greet them', optional: true, value: v.salutation, hint: 'For example “Professor Lee”. Leave blank and we’ll use their title and last name.' })}
      ${field({ id: 'notes', label: 'Notes', optional: true, multiline: true, value: v.notes })}
      <div class="form-actions"><button type="submit" class="btn btn-primary">${r ? 'Save changes' : 'Save recommender'}</button>
      <a class="btn btn-quiet" href="${back}">Cancel</a></div>
    </form>`,
  };
}

/* ---------- Programs ---------- */
export function programsView(ctx) {
  const { data, today } = ctx;
  const head = `<header class="page-head split"><div><h1 id="page-title" tabindex="-1">Programs</h1>
    <p class="lede">Where you’re applying, soonest deadline first.</p></div>
    <a class="btn btn-primary" href="#/programs/new">${icon('plus')}Add a program</a></header>`;
  if (!data.applications.length) {
    return { title: 'Programs', tab: 'programs', html: `${head}<section class="empty-hero compact"><div>
      <h2>No programs yet</h2><p>Add each program you’re applying to with its letter deadline. That date drives every suggestion.</p>
      <a class="btn btn-primary" href="#/programs/new">${icon('plus')}Add your first program</a></div></section>` };
  }
  const list = [...data.applications].sort(byDeadline);
  return {
    title: 'Programs', tab: 'programs',
    html: `${head}<ol class="programs">${list.map((a) => {
      const mine = data.requests.filter((q) => q.applicationId === a.id && q.status !== 'declined');
      const inCount = mine.filter((q) => q.status === 'submitted').length;
      const need = Number(a.lettersNeeded) > 0 ? Number(a.lettersNeeded) : 3;
      const missing = Math.max(0, need - mine.length);
      const dated = isValidDate(a.deadline);
      const days = dated ? diffDays(a.deadline, today) : null;
      const pct = Math.min(100, Math.round((inCount / need) * 100));
      return `<li class="program">
        <div class="program-date">${dated ? `<span>${esc(fmtDay(a.deadline))}</span><span class="muted">${esc(relDays(days))}</span>` : '<span>No deadline yet</span>'}</div>
        <div class="program-main">
          <h2 class="program-name"><a href="#/programs/${a.id}/edit">${esc(a.program)}</a></h2>
          <p class="muted">${esc(a.university)}${a.degree ? `, ${esc(a.degree)}` : ''}</p>
          <div class="meter" role="img" aria-label="${inCount} of ${need} letters submitted"><span style="width:${pct}%"></span></div>
          <p class="program-count">${inCount} of ${need} letters in.${missing ? ` <a href="#/letter/new?app=${encodeURIComponent(a.id)}">${missing === 1 ? 'One more to ask' : `${missing} more to ask`}</a>` : ''}</p>
        </div></li>`;
    }).join('')}</ol>
    <p class="source-line">Letterly can’t see application portals. When a portal says a letter has arrived, mark it Submitted here.</p>`,
  };
}

export function programFormView(ctx, id) {
  const a = id ? findApplication(id) : null;
  if (id && !a) return notFound('This program was removed.');
  const v = a || { university: '', program: '', degree: 'Master’s', deadline: '', lettersNeeded: 3, portalUrl: '', notes: '' };
  return {
    title: a ? 'Edit program' : 'Add a program', tab: 'programs',
    html: `<a class="back" href="#/programs">${icon('back')}Back to Programs</a>
    <header class="page-head"><h1 id="page-title" tabindex="-1">${a ? 'Edit program' : 'Add a program'}</h1></header>
    <form class="form" data-form="program" data-id="${esc(id || '')}" novalidate>
      ${field({ id: 'university', label: 'University', value: v.university })}
      ${field({ id: 'program', label: 'Program', value: v.program, hint: 'For example MSc Computer Science.' })}
      <div class="two">${select({ id: 'degree', label: 'Degree', value: v.degree, options: [{ value: 'Master’s', label: 'Master’s' }, { value: 'PhD', label: 'PhD' }, { value: 'Other', label: 'Other' }] })}
      ${field({ id: 'lettersNeeded', label: 'Letters needed', value: String(v.lettersNeeded ?? 3), inputmode: 'numeric' })}</div>
      ${field({ id: 'deadline', label: 'Letter deadline', value: v.deadline, inputmode: 'numeric', hint: `Type it as YYYY-MM-DD, for example ${addDays(ctx.today, 45)}. Check the portal: letters are sometimes due after the application.` })}
      ${field({ id: 'portalUrl', label: 'Application portal link', optional: true, type: 'url', value: v.portalUrl, hint: 'Starts with https://. We add it to reminder emails so your recommender can find the upload page.' })}
      ${field({ id: 'notes', label: 'Notes', optional: true, multiline: true, value: v.notes })}
      <div class="form-actions"><button type="submit" class="btn btn-primary">${a ? 'Save changes' : 'Save program'}</button>
      <a class="btn btn-quiet" href="#/programs">Cancel</a>
      ${a ? `<button type="button" class="btn btn-quiet danger-text push" data-action="delete-program" data-id="${id}">Delete program</button>` : ''}</div>
    </form>`,
  };
}
