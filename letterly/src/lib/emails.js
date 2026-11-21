// Polite email drafts. Nothing is sent from the app: the student edits, copies and sends.
// Wording follows docs/research-findings.md §2: gentle, concise, specific [2.9]–[2.11]; mention the
// original request date and topic [2.9]; an easy way to say no [2.10], [2.12]; repeat the program,
// deadline and submission link in reminders [2.13]–[2.16]; thank them and share the outcome [2.17].
import { diffDays, fmtDate, isValidDate, shortName, todayISO } from './util.js';

export const KINDS = {
  ask: 'Asking for a letter',
  check_in: 'Gentle follow-up',
  second: 'Short second nudge',
  materials: 'Reminder with the upload link',
  final: 'Short reminder, deadline close',
  late: 'Follow-up after the deadline',
  thanks: 'Thank-you note',
  outcome: 'Telling them how it went',
};
export const TONES = { warm: 'Warm', formal: 'Formal' };

/** Draft kind for a status. Pass the engine item as the 2nd argument to follow its suggestion (action.kind). */
export function defaultKind(status, item) {
  const k = item?.action?.kind;
  if (k && KINDS[k]) return k;
  return { not_asked: 'ask', asked: 'check_in', reminded: 'second', agreed: 'materials', submitted: 'thanks', declined: 'thanks' }[status] || 'check_in';
}

/** opts: { kind, tone, student, rec, app, req, mentionDeadline, offerMaterials, easyOut, today? } → { subject, body } */
export function buildEmail(opts) {
  const warm = opts.tone !== 'formal';
  const { rec, app, req } = opts;
  const me = opts.student?.name?.trim() || '';
  const prog = app ? `${app.program} at ${app.university}` : 'my application';
  const progShort = app ? app.program : 'my application';
  const hasDl = !!(app && isValidDate(app.deadline));
  const dl = hasDl ? fmtDate(app.deadline) : '';
  const today = isValidDate(opts.today) ? opts.today : todayISO();
  const past = hasDl && diffDays(app.deadline, today) < 0;
  const askedOn = req?.askedOn && isValidDate(req.askedOn) ? fmtDate(req.askedOn) : '';
  const course = String(rec?.courses || '').split(/[;,]/)[0].trim();
  const link = app?.portalUrl ? String(app.portalUrl).trim() : '';
  const L = [`Dear ${shortName(rec)},`, ''];
  let subject = '';
  const para = (t) => { L.push(t, ''); };

  const easyOut = (text) => {
    if (opts.easyOut) para(text || (warm
      ? 'If this term is too busy, please just say so. I will completely understand.'
      : 'If you are unable to write the letter, please let me know and I will make other arrangements.'));
  };
  const offer = () => {
    if (opts.offerMaterials) para(warm
      ? 'If it helps, I am happy to resend my CV, my statement draft or anything else you need.'
      : 'I would be glad to resend my CV, statement of purpose or any other material.');
  };
  const portal = (lead = 'You can upload the letter here') => {
    para(link ? `${lead}: ${link}` : 'The program should have emailed you an upload link. Please let me know if it has not arrived.');
  };

  let kind = opts.kind;
  if (kind === 'materials' && past) kind = 'late'; // a "due on" reminder reads wrongly once the date has gone

  switch (kind) {
    case 'ask':
      subject = `Recommendation letter request: ${app ? `${app.program}, ${app.university}` : 'graduate application'}`;
      para(warm ? 'I hope you are well.' : 'I hope this message finds you well.');
      para(`I am applying to ${prog}. ${course ? `You know my work from ${course}, and I` : 'I'} would be grateful if you felt able to write a strong letter of recommendation for me.`);
      para((opts.mentionDeadline && dl ? `The letter is due ${dl}. ` : '') +
        'If you agree, I will send my CV, transcript, a draft of my statement, a few points you might mention and the submission steps. I will only add you to the application portal once you have said yes.');
      easyOut(warm
        ? 'I know this is a busy time of year, so please feel free to say no if you cannot take it on.'
        : 'I understand that you receive many requests and will respect your decision either way.');
      para('Thank you for considering it.');
      break;
    case 'check_in':
      subject = `Following up: recommendation letter for ${progShort}`;
      para(warm ? 'I hope your week is going well.' : 'I hope you are well.');
      para(`I wanted to gently follow up on my email${askedOn ? ` of ${askedOn}` : ''} asking whether you could write a letter of recommendation for ${prog}.` +
        (opts.mentionDeadline && dl ? ` The letter is due ${dl}.` : ''));
      para(warm ? 'I know how full your inbox must be, so a short reply is plenty.' : 'I appreciate how busy this time of year is.');
      offer();
      easyOut();
      para('Thank you in advance for considering it.');
      break;
    case 'second':
      subject = `Quick note: recommendation letter for ${progShort}`;
      para(`I know you have a lot on your plate, so this is just a short note about my request${askedOn ? ` of ${askedOn}` : ''} for a recommendation letter for ${prog}.` +
        (opts.mentionDeadline && dl ? ` The letter is due ${dl}.` : ''));
      para(warm ? 'A quick "yes" or "not this time" would help me plan.' : 'A brief reply letting me know whether you are able to write the letter would help me plan.');
      offer();
      easyOut();
      para('Thank you for your time.');
      break;
    case 'materials':
      subject = `Reminder: recommendation letter${dl ? ` due ${dl}` : ''}`;
      para(`Thank you again for agreeing to write a letter for ${prog}. This is just a friendly reminder${dl ? ` that it is due ${dl}` : ''}.`);
      portal();
      offer();
      para('Thank you so much for your help.');
      break;
    case 'final':
      subject = `Quick reminder: letter for ${progShort}${dl ? `, due ${dl}` : ''}`;
      para(`A quick reminder that the recommendation letter for ${prog} is due ${dl || 'soon'}. If you have already submitted it, thank you, and please ignore this note.`);
      portal();
      offer();
      para('Thank you again for your help.');
      break;
    case 'late':
      subject = `Recommendation letter for ${progShort}`;
      para(warm ? 'I hope you are well.' : 'I hope this message finds you well.');
      para(`I wanted to check in about the recommendation letter for ${prog}${dl ? `, which was due ${dl}` : ''}. I have not seen it come through yet, though the portal may simply not have updated.`);
      portal('If it is still possible, you can upload it here');
      offer();
      para('Thank you again for your support.');
      break;
    case 'thanks':
      if (req?.status === 'declined') {
        subject = 'Thank you for letting me know';
        para(`Thank you for letting me know about the letter for ${prog}. I appreciate you telling me, and I hope to stay in touch.`);
      } else {
        subject = 'Thank you for the recommendation letter';
        para(`Thank you for submitting your letter for ${prog}. I really appreciate the time and care it took.`);
        para('I will let you know how the application goes.');
      }
      break;
    case 'outcome':
      subject = `An update on my application${app ? ` to ${app.university}` : ''}`;
      // A complete sentence the student can send as is, or edit to add the result. No brackets to forget.
      para(`Thank you again for your letter for ${prog}. I have now heard back about my application, and I wanted you to be one of the first to know.`);
      para('Whatever the result, your support made a real difference, and I am very grateful. I would be happy to tell you more about it and my next steps.');
      break;
    default:
      subject = 'Recommendation letter';
  }
  L.push(warm ? 'With many thanks,' : 'Kind regards,');
  if (me) L.push(me);
  return { subject, body: L.join('\n') };
}

export const mailto = (to, subject, body) =>
  `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
