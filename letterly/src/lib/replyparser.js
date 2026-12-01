// Reads a recommender's reply and works out what it means. Rule-based and fully on the phone:
// nothing is sent to a server or an AI service, and nothing is stored except the one sentence
// that justified a status change (so the student can see why, and undo).
//
// Honest limits: language is ambiguous. So every answer carries a confidence, and callers act on their
// own only above AUTO_APPLY. Anything less sure is shown to the student as a suggestion to confirm.

export const AUTO_APPLY = 0.85;

/** Remove quoted history, signatures and "sent from" footers so only the new words are read. */
export function cleanReply(raw) {
  let t = String(raw || '').replace(/\r\n?/g, '\n').replace(/[’‘]/g, "'");
  t = t.replace(/<[^>]+>/g, ' ');                                       // stray HTML tags
  const cut = [
    /\n[ \t]*on\b[^\n]{0,200}\n?[^\n]{0,120}\bwrote:/i,                 // "On Mon, 23 Nov ... wrote:" (may wrap)
    /\bon (mon|tue|wed|thu|fri|sat|sun|\d{1,2})[^\n]{0,160}\bwrote:/i,  // the same on one line (previews)
    /\n[ \t]*-{2,}\s*(original|forwarded) message/i,
    /\n[ \t]*_{5,}/, /\n[ \t]*from:[^\n]+\n[ \t]*(sent|date):/i,         // Outlook headers
    /\n[ \t]*sent from my /i, /\n[ \t]*get outlook for /i,
    /\n--[ \t]*\n/,                                                     // signature delimiter
  ];
  for (const re of cut) { const m = re.exec(t); if (m && m.index > 0) t = t.slice(0, m.index); }
  t = t.split('\n').filter((l) => !/^\s*>/.test(l)).join('\n');          // quoted lines
  return t.replace(/\s+/g, ' ').trim().slice(0, 1500);
}

const rx = (...parts) => new RegExp(parts.join('|'), 'i');

const AUTOREPLY = rx(
  '\\bout of (the )?office\\b', '\\bautomatic reply\\b', '\\bauto-?reply\\b', '\\bauto-?response\\b', '\\bautomated (reply|response|message)\\b',
  '\\bi am (currently )?(away|out of the office) (until|from)\\b', '\\bwill (be )?(back|return)(ing)? (on|in|after)\\b.{0,40}\\b(limited|no) access to email\\b',
);

const DECLINE = rx(
  "\\b(unable|not able) to (write|provide|support|serve|act as|give|do)\\b",
  "\\b(can't|cannot|can not|won't be able to|will not be able to|wouldn't be able to|would not be able to|am not able to|am unable to) (really |possibly )?(write|provide|support|recommend|serve|give|do|act)\\b",
  "\\b(have to|must|need to|going to|will have to|afraid i (must|have to|will have to)|regret(fully)? to) decline\\b",
  "\\bi(?:'m| am) (afraid|sorry|sad) (that )?i (can't|cannot|won't|am unable|am not able)\\b",
  "\\bregret to (inform|say|tell)\\b",
  "\\bnot (in a position|the (best|right|ideal) (person|fit|choice)|comfortable (writing|recommending))\\b",
  "\\b(too busy|no (time|capacity|bandwidth)|over-?committed|fully booked|swamped)\\b.{0,60}\\b(write|letters?|recommend)",
  "\\b(would|might|could) (suggest|recommend) (that )?you (ask|approach|contact|try) (someone|another|a different|other|dr|prof)",
  "\\bdo(?:n't| not) (think|feel) i(?:'m| am) (the )?(right|best|well[- ]placed|a good fit)\\b",
  "\\b(decline|declining) (to write|your request|this request)\\b",
);

const AGREE_STRONG = rx(
  "\\b(happy|glad|pleased|delighted|honou?red|willing|thrilled|more than happy|very happy|only too happy)\\s+to\\s+(write|help|support|recommend|do|provide|be|serve|act|submit|oblige)\\b",
  "\\bi(?:'d| would) (be )?(happy|glad|pleased|delighted|honou?red|love|like) (to|for)\\b",
  "\\bwould be (a )?(happy|glad|pleased|delighted|honou?red|pleasure)\\b",
  "\\b(it would|it'd) be (my|a) (pleasure|honou?r)\\b",
  "\\bi(?:'ll| will) (gladly|happily|certainly|definitely|be glad to|be happy to) ",
  "\\bi (can|will|shall|'ll) (certainly |definitely |gladly )?(write|do|provide|support|submit|upload) (you )?(a|the|that|this|it|your|one)\\b",
  "\\b(happy|glad|pleased|delighted|willing)\\s+to[.,!]", "\\bcount me in\\b", "\\bi(?:'m| am) (in|on board|willing)\\b", "\\bi (accept|agree)\\b", "\\bi'd be (delighted|happy|glad)\\b",
  "\\bi (can|will) (do|write) (that|this|it)\\b",
);
const AGREE_WEAK = rx(
  "^(yes|yep|yeah|sure|ok|okay|of course|certainly|absolutely|no problem|no worries|definitely|sounds good)\\b",
  "\\b(yes|of course|certainly|absolutely|no problem|sure thing)[,.! ]",
);
const AGREE_IMPLICIT = rx(
  "\\bplease (send|share|forward|email|provide) (me )?(your|the|a|an|any)?\\s*(cv|resume|résumé|draft|statement|sop|materials|details|transcripts?|list|deadlines?|information)\\b",
  "\\bsend me (your|the|a|an)\\s*(cv|resume|résumé|draft|statement|sop|materials|details|transcripts?|list|deadlines?)\\b",
);

const SUBMITTED = rx(
  "\\b(i(?:'ve| have)|i just|just|already|i)\\s+(submitted|uploaded|sent in|completed|filed)\\b.{0,60}\\b(letter|recommendation|reference|it|portal)\\b",
  "\\b(letter|recommendation|reference)\\b.{0,40}\\b(has been|was|is now|is)\\s+(submitted|uploaded|sent in|completed|filed|in)\\b",
  "\\bsubmitted (it|the letter|my letter|your letter|the recommendation|the reference)\\b",
  "\\buploaded (it|the letter|my letter|your letter|the recommendation)\\b",
);

const HEDGE = rx(
  "\\bi(?:'ll| will) (try|see|check|let you know|get back)\\b", "\\bi (might|may|could possibly)\\b", "\\bmaybe\\b", "\\bperhaps\\b", "\\bnot sure\\b",
  "\\bit depends\\b", "\\bif (i|time|my schedule|work)\\b", "\\blet me (check|see|think|get back)\\b", "\\bget back to you\\b", "\\bpending\\b",
  "\\bno promises\\b", "\\bdon't know yet\\b",
);

const ACK = rx(
  "\\b(got|received|saw|read) (your|the) (email|message|request|note)\\b", "\\bwill (look|get|have a look)\\b", "\\bi('ll| will) look\\b",
  "\\bthanks? for (the )?(update|reminder|message|email|letting me know|reaching out)\\b.{0,40}$",
);
const QUESTION = rx('\\?', '^(could|can|would|what|which|when|how|do|is|are|where)\\b', '\\bplease (tell|let me know|clarify|remind)\\b');
const CONTRAST = /\b(but|however|although|unfortunately|that said|though)\b/i;

const sentenceWith = (text, re) => {
  const parts = text.split(/(?<=[.!?])\s+/);
  const hit = parts.find((s) => re.test(s)) || text.slice(0, 120);
  return hit.length > 110 ? `${hit.slice(0, 107)}...` : hit;
};

/**
 * @param {string} body    reply text (may include quoted history)
 * @param {string} subject optional subject line (helps spot auto-replies)
 * @returns {{label: 'agreed'|'declined'|'submitted'|'question'|'auto'|'unknown', confidence: number, evidence: string, why: string}}
 */
export function classifyReply(body, subject = '') {
  const text = cleanReply(body);
  const lc = text.toLowerCase().replace(/can't wait/g, 'look forward').replace(/cannot wait/g, 'look forward');
  if (!lc) return { label: 'unknown', confidence: 0, evidence: '', why: 'empty' };

  if (AUTOREPLY.test(`${subject}\n${lc.slice(0, 500)}`) && !AGREE_STRONG.test(lc) && !DECLINE.test(lc)) {
    return { label: 'auto', confidence: 0.98, evidence: sentenceWith(text, AUTOREPLY), why: 'automatic reply' };
  }

  const decl = DECLINE.test(lc);
  const strong = AGREE_STRONG.test(lc);
  const weak = AGREE_WEAK.test(lc);
  const implicit = AGREE_IMPLICIT.test(lc);
  const sub = SUBMITTED.test(lc);
  const hedge = HEDGE.test(lc);
  const asks = QUESTION.test(lc);
  const agree = strong || weak || implicit;

  const butYes = /\bbut\b.{0,80}\b(i can(?!['’]?t| not)|i will(?! not)|i'll|i could(?!n['’]?t| not)|i'd be|happy|glad|willing)\b/i.test(lc);
  if (decl && (agree || butYes) && !sub) {
    return { label: 'unknown', confidence: 0.3, evidence: sentenceWith(text, DECLINE), why: 'mixed: both a yes and a no' };
  }
  if (decl) {
    return { label: 'declined', confidence: hedge ? 0.7 : 0.92, evidence: sentenceWith(text, DECLINE), why: 'declines' };
  }
  if (sub && !hedge) {
    const explicit = /\b(letter|recommendation|reference|portal)\b/i.test(lc);
    return { label: 'submitted', confidence: explicit ? 0.9 : 0.78, evidence: sentenceWith(text, SUBMITTED), why: 'says the letter is in' };
  }
  if (agree) {
    let c = strong ? 0.92 : weak ? 0.88 : 0.78;
    if (weak && !strong) {
      // A bare "yes" is only safe when it stands alone. In a longer message it is a suggestion for the student to confirm.
      const words = lc.split(' ').length;
      if (CONTRAST.test(lc)) c = 0.55;
      else if (ACK.test(lc)) c = 0.5;
      else if (words > 8 || asks) c = 0.78;
    }
    if (strong && CONTRAST.test(lc) && /\b(but|however|although)\b/i.test(lc) && /\b(deadline|time|busy|travel|away|late|tight|short)\b/i.test(lc)) c = Math.min(c, 0.7);
    if (hedge) c = Math.min(c, 0.7);
    return { label: 'agreed', confidence: c, evidence: sentenceWith(text, strong ? AGREE_STRONG : weak ? AGREE_WEAK : AGREE_IMPLICIT), why: strong ? 'says they are happy to write' : weak ? 'says yes' : 'asks for your materials' };
  }
  if (asks) return { label: 'question', confidence: 0.8, evidence: sentenceWith(text, QUESTION), why: 'asks you something' };
  return { label: 'unknown', confidence: 0.2, evidence: '', why: 'unclear' };
}
