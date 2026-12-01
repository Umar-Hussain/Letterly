// Email sync (Android): reads who emailed whom, and when, from the student's Gmail, and keeps the requests up to date.
//
// Privacy, in plain terms:
//  - Letterly asks Google for read-only access. It never sends, deletes or changes mail, and never touches attachments.
//  - It only looks at messages to or from the people on the student's recommender list.
//  - For most messages it reads headers only (From, To, Subject, date, a short preview). To understand a recommender's REPLY it
//    may read that one message's text, on the phone, with a rule-based parser (replyparser.js). Nothing is sent to any server or AI service.
//  - The access token stays in memory. Nothing from Gmail is saved except the status changes the student can see and undo,
//    each with the one sentence that justified it in the request's history.
import { registerPlugin } from '@capacitor/core';
import { isNative } from './firebase.js';
import * as D from './data.js';
import { planMailSync, decideReply, localDay } from '../lib/mailsync.js';
import { classifyReply, AUTO_APPLY } from '../lib/replyparser.js';
import { addDays, shortName } from '../lib/util.js';

const Native = registerPlugin('GmailAccess');
const API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
const MAX_DAYS_BACK = 90;
const MAX_MESSAGES = 150;

export const inboxSupported = () => isNative;

/* ---------- Small per-account memory on this phone: is sync on, when did it last run, what was dismissed ---------- */
const memKey = (uid) => `letterly.mail.v1.${uid}`;
function readMem(uid) {
  try { return { on: false, last: 0, dismissed: [], ...JSON.parse(localStorage.getItem(memKey(uid)) || '{}') }; } catch { return { on: false, last: 0, dismissed: [] }; }
}
function writeMem(uid, mem) {
  try { localStorage.setItem(memKey(uid), JSON.stringify({ ...mem, dismissed: mem.dismissed.slice(-200) })); } catch { /* storage blocked: sync still works for this session */ }
}

/** What the screens show. */
export const inbox = { uid: null, on: false, status: 'off', last: 0, review: [], note: '' };
const listeners = new Set();
export const onInboxChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn());

export function initInbox(uid) {
  const mem = readMem(uid);
  Object.assign(inbox, { uid, on: mem.on && inboxSupported(), status: mem.on && inboxSupported() ? 'idle' : 'off', last: mem.last, review: [], note: '' });
  emit();
}
export function resetInbox() { Object.assign(inbox, { uid: null, on: false, status: 'off', last: 0, review: [], note: '' }); emit(); }

/* ---------- Google ---------- */
async function token(interactive) {
  const r = await Native.authorize({ interactive });
  if (r.needsConsent) return null;
  return r.accessToken || null;
}

const addrs = (v) => (String(v || '').toLowerCase().match(/[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}/g) || []);
const header = (msg, name) => (msg.payload?.headers || []).find((h) => h.name.toLowerCase() === name)?.value || '';

async function gmail(path, accessToken) {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.ok) return res.json();
  const err = new Error(`gmail ${res.status}`);
  err.status = res.status;
  throw err;
}

async function fetchMessages(accessToken, emails, sinceDay) {
  const who = emails.map((e) => `from:${e} OR to:${e}`).join(' OR ');
  const q = encodeURIComponent(`(${who}) after:${sinceDay.replaceAll('-', '/')}`);
  const list = await gmail(`?q=${q}&maxResults=${MAX_MESSAGES}&fields=messages(id)`, accessToken);
  const ids = (list.messages || []).map((m) => m.id);
  const out = [];
  const fields = encodeURIComponent('id,internalDate,labelIds,snippet,payload/headers');
  for (let i = 0; i < ids.length; i += 8) { // a few at a time, so a slow phone connection isn't flooded
    const batch = await Promise.all(ids.slice(i, i + 8).map((id) =>
      gmail(`/${id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&fields=${fields}`, accessToken)));
    for (const m of batch) {
      const sent = (m.labelIds || []).includes('SENT');
      out.push({
        id: m.id, ts: Number(m.internalDate), direction: sent ? 'out' : 'in',
        from: addrs(header(m, 'from'))[0] || '', to: [...addrs(header(m, 'to'))],
        subject: header(m, 'subject').slice(0, 200), snippet: String(m.snippet || '').slice(0, 220),
      });
    }
  }
  return out;
}


/* ---------- Reading one reply (text only, in memory) ---------- */
const decode = (s) => {
  try {
    const bin = atob(String(s).replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch { return ''; }
};
function textOf(payload) {
  const plain = [];
  const html = [];
  (function walk(p) {
    if (!p) return;
    if (p.mimeType === 'text/plain' && p.body?.data) plain.push(decode(p.body.data));
    else if (p.mimeType === 'text/html' && p.body?.data) html.push(decode(p.body.data));
    (p.parts || []).forEach(walk);
  })(payload);
  return (plain.length ? plain : html).join('\n').slice(0, 20000);
}
async function fetchBody(accessToken, id) {
  const m = await gmail(`/${id}?format=full&fields=payload`, accessToken);
  return textOf(m.payload);
}

const STATUS_WORDS = {
  agreed: (who) => `${who} said yes. Marked “Said yes”.`,
  declined: (who) => `${who} can’t write it. Marked “Can’t write”.`,
  submitted: (who) => `${who} says the letter is in. Marked “Submitted”.`,
};

/* ---------- Public actions ---------- */
let busy = false;

/** Connect (asks Google for approval) or check now (silent). Returns a short summary for a toast, or null. */
export async function syncInbox({ interactive = false, today } = {}) {
  if (!inboxSupported() || !inbox.uid || busy) return null;
  const uid = inbox.uid;
  const mem = readMem(uid);
  if (!interactive && !mem.on) return null;
  busy = true;
  inbox.status = 'checking'; inbox.note = '';
  emit();
  try {
    const accessToken = await token(interactive);
    if (!accessToken) { inbox.status = 'needs-consent'; return null; }
    if (!mem.on) { mem.on = true; inbox.on = true; }

    const { recommenders, applications, requests } = D.store;
    const emails = [...new Set(recommenders.map((r) => String(r.email || '').trim().toLowerCase()).filter(Boolean))].slice(0, 25);
    const open = requests.filter((r) => !['submitted', 'declined'].includes(r.status));
    if (!emails.length || !open.length) { inbox.review = []; inbox.status = 'ok'; inbox.last = Date.now(); return { changed: 0 }; }

    const oldest = open.map((r) => r.createdOn || today).sort()[0];
    const floor = addDays(today, -MAX_DAYS_BACK);
    const sinceDay = addDays(oldest < floor ? floor : oldest, -1);
    const messages = await fetchMessages(accessToken, emails, sinceDay);

    const plan = planMailSync({ recommenders, applications, requests, messages, dismissed: mem.dismissed });
    const undos = plan.auto.map((a) => D.logSent(a.requestId, a.kind === 'asked' ? 'ask' : 'check_in', a.on, 'from Gmail'));
    let changed = plan.auto.length;
    const notes = [];

    // Replies: read what they mean. Act alone only when very sure; otherwise ask, with a suggestion.
    const keep = [];
    for (const item of plan.review) {
      if (item.type !== 'replied') { keep.push(item); continue; }
      let cls = classifyReply(item.snippet, item.subject);
      let text = item.snippet;
      if (cls.confidence < AUTO_APPLY && cls.label !== 'auto') {
        try {
          const full = await fetchBody(accessToken, item.mailId);
          const better = full ? classifyReply(full, item.subject) : null;
          if (better && better.confidence >= cls.confidence) { cls = better; text = full; }
        } catch { /* the preview alone is enough to ask the student */ }
      }
      const d = decideReply(item, cls, { requests: D.store.requests, applications, text });
      if (d.action === 'ignore') { mem.dismissed.push(item.key); continue; }
      if (d.action === 'apply') {
        const who = shortName(D.findRecommender(item.recId));
        const note = `From ${who}’s reply: “${d.evidence}”`;
        for (const id of d.requestIds) undos.push(D.setStatus(id, d.status, item.on, note));
        changed += d.requestIds.length;
        notes.push(STATUS_WORDS[d.status](who));
        mem.dismissed.push(item.key);
        continue;
      }
      keep.push({ ...item, suggest: d.suggest || null });
    }
    inbox.review = keep;
    inbox.status = 'ok';
    inbox.last = Date.now();
    const message = !changed ? '' : notes.length === 1 && changed === plan.auto.length + notes.length ? notes[0] : `Updated ${changed === 1 ? 'one request' : `${changed} requests`} from your email.`;
    return { changed, message, undo: () => undos.forEach((u) => u && u()) };
  } catch (e) {
    inbox.status = e?.status === 401 || e?.code === 'cancelled' ? 'needs-consent' : 'error';
    inbox.note = e?.code === 'cancelled' ? 'Gmail access wasn’t approved.'
      : e?.status === 403 ? 'Google blocked the request. The Gmail API may not be switched on for this app yet.'
        : e?.status === 429 ? 'Google asked us to slow down. Try again in a minute.'
          : !navigator.onLine ? 'You’re offline. We’ll check again when you’re back.'
            : 'Couldn’t reach Gmail just now. Try again in a moment.';
    return null;
  } finally {
    writeMem(uid, { ...mem, on: mem.on || inbox.status === 'ok', last: inbox.last || mem.last });
    busy = false;
    emit();
  }
}

export function disconnectInbox() {
  const mem = readMem(inbox.uid);
  writeMem(inbox.uid, { ...mem, on: false });
  Object.assign(inbox, { on: false, status: 'off', review: [], note: '' });
  emit();
}

export function dismissReview(key) {
  const mem = readMem(inbox.uid);
  writeMem(inbox.uid, { ...mem, dismissed: [...mem.dismissed, key] });
  inbox.review = inbox.review.filter((r) => r.key !== key);
  emit();
}

export { localDay };
