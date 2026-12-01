// Turns a list of email headers into updates for the student's requests. Pure functions: no network, no storage.
//
// What counts as evidence:
//  - The student SENT an email to a recommender  -> the request was asked, or a follow-up went out.
//  - A recommender REPLIED                        -> replyparser.js reads it; decideReply() acts only when it is very sure,
//                                                    otherwise the student is asked with a suggestion.
//
import { AUTO_APPLY } from './replyparser.js';

// A message is {id, ts (ms since epoch), direction: 'in' | 'out', from, to: [address], subject, snippet?}.

const pad = (n) => String(n).padStart(2, '0');
/** YYYY-MM-DD in the phone's own time zone. */
export const localDay = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const WAITING = ['asked', 'reminded'];
const GENERIC = new Set(['university', 'universität', 'universite', 'institute', 'technology', 'college', 'school', 'the', 'of', 'and', 'for', 'state', 'master', 'masters', 'program', 'programme']);

export const norm = (s) => String(s || '').trim().toLowerCase();

/** Words from the university name that a subject line would plausibly contain, e.g. "toronto", "delft". */
function keywords(app) {
  const words = norm(app.university).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4 && !GENERIC.has(w));
  return [...new Set(words)];
}
export function mentionsProgram(subject, app) {
  const s = norm(subject);
  if (!s) return false;
  const prog = norm(app.program);
  return (prog.length >= 6 && s.includes(prog)) || keywords(app).some((w) => s.includes(w));
}

const lastEvent = (r) => [r.askedOn, ...(r.followUps || []).map((f) => f.on)].filter(Boolean).sort().pop() || '';

/**
 * @returns {{auto: Array, review: Array}}
 *  auto:   {requestId, kind: 'asked' | 'followup', on, mailId}  safe to apply without asking
 *  review: {key, type: 'which', recId, on, subject, requestIds}
 *          {key, type: 'replied', recId, on, subject, snippet, requestIds}
 */
export function planMailSync({ recommenders, applications, requests, messages, dismissed = [] }) {
  const auto = [];
  const review = [];
  const skip = new Set(dismissed);
  const appOf = new Map(applications.map((a) => [a.id, a]));

  for (const rec of recommenders) {
    const addr = norm(rec.email);
    if (!addr) continue;
    const mine = messages
      .filter((m) => (m.direction === 'out' ? (m.to || []).map(norm).includes(addr) : norm(m.from) === addr))
      .sort((a, b) => a.ts - b.ts);
    if (!mine.length) continue;

    // Work on copies so a later message sees what an earlier one just changed.
    const reqs = requests.filter((r) => r.recommenderId === rec.id).map((r) => ({ ...r, followUps: [...(r.followUps || [])] }));
    const byId = new Map(reqs.map((r) => [r.id, r]));

    for (const m of mine) {
      if (m.direction !== 'out') continue;
      const on = localDay(m.ts);
      const fresh = reqs.filter((r) => r.status === 'not_asked' && on >= (r.createdOn || ''));
      if (fresh.length) {
        const named = fresh.filter((r) => appOf.get(r.applicationId) && mentionsProgram(m.subject, appOf.get(r.applicationId)));
        const target = named.length === 1 ? named : fresh.length === 1 ? fresh : null;
        if (target) {
          for (const r of target) { auto.push({ requestId: r.id, kind: 'asked', on, mailId: m.id }); r.status = 'asked'; r.askedOn = on; }
        } else if (!skip.has(`which:${m.id}`)) {
          review.push({ key: `which:${m.id}`, type: 'which', recId: rec.id, on, subject: m.subject || '', requestIds: fresh.map((r) => r.id) });
        }
        continue;
      }
      for (const r of reqs.filter((q) => WAITING.includes(q.status) && on >= (q.createdOn || ''))) {
        const since = lastEvent(r);
        // An unanswered reply sits between the last event and this email: this is the student answering it, not a nudge.
        const replied = mine.some((x) => x.direction === 'in' && x.ts < m.ts && localDay(x.ts) > since && localDay(x.ts) > (r.repliedOn || ''));
        if (on > since && !replied) {
          auto.push({ requestId: r.id, kind: 'followup', on, mailId: m.id });
          r.followUps.push({ on });
          r.status = 'reminded';
        }
      }
    }

    const lastIn = [...mine].reverse().find((m) => m.direction === 'in');
    if (lastIn) {
      const on = localDay(lastIn.ts);
      const all = [...byId.values()];
      const waiting = all.filter((r) => WAITING.includes(r.status) && on >= (r.askedOn || '9999') && (r.repliedOn || '') < on);
      // Letters already agreed can only change on a reply that says "submitted", so they are listed separately.
      const agreed = all.filter((r) => r.status === 'agreed' && on > (r.agreedOn || r.repliedOn || '9999'));
      const key = `replied:${rec.id}:${lastIn.id}`;
      if ((waiting.length || agreed.length) && !skip.has(key)) {
        review.push({
          key, type: 'replied', recId: rec.id, mailId: lastIn.id, on, subject: lastIn.subject || '', snippet: lastIn.snippet || '',
          requestIds: waiting.map((r) => r.id), agreedIds: agreed.map((r) => r.id),
        });
      }
    }
  }
  return { auto, review };
}

/**
 * Decide what to do with a classified reply. Pure.
 * @param item  a 'replied' review item from planMailSync
 * @param cls   result of classifyReply (label, confidence, evidence)
 * @returns {{action: 'ignore'} | {action: 'apply', status, requestIds, evidence} | {action: 'ask', suggest?: {choice, evidence}}}
 */
export function decideReply(item, cls, { requests, applications, text = '' }) {
  if (cls.label === 'auto') return { action: 'ignore' };
  const appOf = new Map(applications.map((a) => [a.id, a]));
  const reqOf = new Map(requests.map((r) => [r.id, r]));
  const waiting = item.requestIds || [];
  const agreed = item.agreedIds || [];
  const sure = cls.confidence >= AUTO_APPLY;
  const choice = { agreed: 'agreed', declined: 'declined', submitted: 'submitted', question: 'question' }[cls.label];

  // Programs the reply names. If it names some but not all of the waiting letters, it is about those only: ask.
  const named = (ids) => ids.filter((id) => { const a = appOf.get(reqOf.get(id)?.applicationId); return a && mentionsProgram(text, a); });

  if (cls.label === 'submitted') {
    const ids = [...waiting, ...agreed];
    const some = named(ids);
    const scoped = some.length && some.length < ids.length;
    if (sure && !scoped) return { action: 'apply', status: 'submitted', requestIds: ids, evidence: cls.evidence };
    return { action: 'ask', suggest: { choice: 'submitted', evidence: cls.evidence } };
  }
  if (!waiting.length) return { action: 'ignore' }; // only already-agreed letters, and the reply isn't about submitting
  if (cls.label === 'agreed' || cls.label === 'declined') {
    const some = named(waiting);
    const scoped = waiting.length > 1 && some.length > 0 && some.length < waiting.length;
    if (sure && !scoped) return { action: 'apply', status: cls.label, requestIds: waiting, evidence: cls.evidence };
    return { action: 'ask', suggest: { choice, evidence: cls.evidence, scoped } };
  }
  if (cls.label === 'question') return { action: 'ask', suggest: { choice: 'question', evidence: cls.evidence } };
  return { action: 'ask' };
}
