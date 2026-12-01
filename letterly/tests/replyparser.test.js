// The reply parser is tested on a hand-written set of realistic replies (not a statistical benchmark: I wrote them,
// so real mail will be messier). Two promises are checked:
//   SAFETY:   no message is ever auto-applied (confidence >= AUTO_APPLY) with the wrong meaning.
//   COVERAGE: the clear yes / no / submitted replies are recognised with enough confidence to act on.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { classifyReply, cleanReply, AUTO_APPLY } from '../src/lib/replyparser.js';

const Q = '\n\nOn Mon, Nov 23, 2026 at 10:14 AM Amina Rahman <amina@example.com> wrote:\n> Dear Dr. Khan, I hope you are well. I am applying to several master’s programs and wondered whether you could write a letter of recommendation. The deadline is December 11 and I would be grateful for any help.\n> Best, Amina';

// expect: agreed | declined | submitted | question | auto | unsure  ("unsure" must NOT be acted on automatically)
const corpus = [
  // ---- clear yes
  ['agreed', 'Hi Amina, I would be happy to write a letter for you. Please send me your CV and a list of programs.'],
  ['agreed', 'Dear Amina,\n\nI would be glad to support your application. Could you send the deadlines?\n\nBest,\nDr. Khan'],
  ['agreed', 'Happy to help! Send me the details.' + Q],
  ['agreed', 'Yes, of course. I\'d be delighted to write for you.'],
  ['agreed', 'Sure, I can write that for you. When is the earliest deadline?'],
  ['agreed', 'Absolutely. It would be my pleasure to recommend you.'],
  ['agreed', 'Yes.'],
  ['agreed', 'Sure!' + Q],
  ['agreed', 'No problem at all, I will write the letter and upload it before the deadline.'],
  ['agreed', 'I am pleased to write a letter for you. You were one of the strongest students in my class.'],
  ['agreed', 'Count me in. Send me the portal links when you have them.'],
  ['agreed', 'Hello Amina, glad to hear about your plans. I will gladly write the recommendation. Please share your CV.'],
  ['agreed', 'Of course! Happy to be a reference.\n\nSent from my iPhone\n\nOn 23 Nov 2026, at 10:14, Amina wrote:\n> Could you write me a letter? I am afraid it is short notice, I cannot wait much longer.'],
  ['agreed', 'Yes, I can do that. Please send me your CV and statement of purpose.'],
  ['agreed', 'Dear Amina, thank you for thinking of me. I\'d be happy to write on your behalf.'],
  ['agreed', 'I accept. Please forward the portal link.'],
  ['agreed', 'Certainly, glad to help.'],
  ['agreed', 'Hi, I am willing to write the letter. Can you remind me which courses you took with me?'],
  ['agreed', 'Yes, happy to. Deadline is the 11th, right?'],
  ['agreed', 'Sounds good, I will write it. Please send me your resume.'],
  // ---- clear no
  ['declined', 'Dear Amina, unfortunately I am unable to write a letter for you this term. I would suggest asking another professor.'],
  ['declined', 'Hi Amina, I\'m afraid I have to decline. I am swamped with letters right now and would not be able to do yours justice.'],
  ['declined', 'Thank you for asking, but I can\'t write a letter for you this time. Sorry!'],
  ['declined', 'I regret to inform you that I will not be able to write the letter.'],
  ['declined', 'Unfortunately I am not in a position to recommend you for these programs.'],
  ['declined', 'I do not think I am the best person to write this letter. You may want to ask Dr. Tan, who supervised your project.'],
  ['declined', 'Sorry, I cannot write one. I am too busy with letters this month.'],
  ['declined', 'Thanks for reaching out. I must decline, as I am on leave and cannot write letters.' + Q],
  ['declined', 'I am sorry, but I won\'t be able to write for you. I recommend you approach someone else soon.'],
  ['declined', 'Hello Amina, I\'m unable to support this request. Best of luck!'],
  // ---- already submitted
  ['submitted', 'Hi Amina, I have submitted the letter through the portal. Good luck!'],
  ['submitted', 'Just uploaded your recommendation to the Toronto portal.'],
  ['submitted', 'The letter has been submitted. Let me know if the portal shows any problem.'],
  ['submitted', 'Done. I already submitted the letter yesterday.' + Q],
  ['submitted', 'I\'ve uploaded the recommendation. Best wishes with the applications.'],
  // ---- questions only
  ['question', 'Hi Amina, which program is this for, and what is the deadline?'],
  ['question', 'Could you tell me which courses you took with me?'],
  ['question', 'What do I need to submit, and where?' + Q],
  ['question', 'Do you have a draft of your statement I could look at?'],
  ['question', 'When exactly do you need this by?'],
  // ---- automatic replies
  ['auto', 'Thank you for your email. I am out of the office until 5 December with limited access to email. For urgent matters contact the department office.'],
  ['auto', 'Automatic reply: I am currently away and will respond when I return on 2 December.'],
  ['auto', 'This is an automated response. I am out of the office and will return on Monday.'],
  // ---- should never be acted on automatically
  ['unsure', 'I would be happy to write it, but unfortunately I am away until December 10 and cannot meet the deadline.'],
  ['unsure', 'I\'ll try to get to it. No promises, my schedule is packed.'],
  ['unsure', 'Let me check my calendar and get back to you.'],
  ['unsure', 'Maybe. Which program is it for?'],
  ['unsure', 'Thanks for the update! Good luck with everything.'],
  ['unsure', 'Yes, but only for one program, I cannot write for all of them.'],
  ['unsure', 'Yes, but I need until the 20th.'],
  ['unsure', 'I might be able to, it depends on my travel.'],
  ['unsure', 'Received. Will look at it next week.'],
  ['unsure', 'Sure, but I do not know if I can make the deadline.'],
  ['unsure', 'Perhaps another professor would be a better fit, but I could write if you cannot find anyone.'],
  ['unsure', 'Can you send a reminder next week? I am busy now.'],
  ['unsure', 'Please see my attached document.'],
  ['unsure', "Hi, yes I got your email. I'll look at it this weekend."],
  ['unsure', 'I am not able to write for Delft, but I can write for Toronto.'],
  ['unsure', "Thanks Amina. I'm happy to help, but I can't write more than two letters this month."],
  ['unsure', 'Sure, no rush. When do you need it?'],
  ['unsure', ''],
  // ---- wording that looks negative or odd but is a yes
  ['agreed', "No, I don't mind at all. Happy to write it."],
  ['agreed', "I can't believe how much you have grown! I'd be glad to write for you."],
  ['agreed', 'Apologies for the delay. I will submit the letter by Friday.'],
  ['agreed', 'Not a problem, I will write it.'],
  ['agreed', 'Yes, I will write for Toronto and Edinburgh.'],
  ['submitted', 'Thank you for your patience. I submitted the letter earlier today.'],
];

const ACTIONABLE = new Set(['agreed', 'declined', 'submitted']);
const acted = (r) => ACTIONABLE.has(r.label) && r.confidence >= AUTO_APPLY;

describe('reply parser on realistic replies', () => {
  test('SAFETY: nothing is auto-applied with the wrong meaning', () => {
    const wrong = [];
    for (const [expect, text] of corpus) {
      const r = classifyReply(text);
      if (acted(r) && r.label !== expect) wrong.push(`${expect} -> ${r.label} (${r.confidence}): ${text.slice(0, 70)}`);
    }
    assert.deepEqual(wrong, []);
  });

  test('COVERAGE: clear yes, no and submitted replies are recognised', () => {
    const clear = corpus.filter(([e]) => ACTIONABLE.has(e));
    const missed = clear.filter(([e, text]) => { const r = classifyReply(text); return !(r.label === e && r.confidence >= AUTO_APPLY); });
    const rate = (clear.length - missed.length) / clear.length;
    console.log(`coverage: ${clear.length - missed.length}/${clear.length} clear replies recognised (${Math.round(rate * 100)}%)`);
    if (missed.length) console.log('missed:\n' + missed.map(([e, t]) => `  [${e}] ${t.slice(0, 80)}`).join('\n'));
    assert.ok(rate >= 0.9, `only ${Math.round(rate * 100)}% recognised`);
  });

  test('questions and auto-replies are labelled, and are never acted on as an answer', () => {
    for (const [e, text] of corpus.filter(([x]) => x === 'question' || x === 'auto')) {
      const r = classifyReply(text);
      assert.equal(r.label, e, `${e}: ${text.slice(0, 60)}`);
    }
  });

  test('the unsure set never reaches the auto-apply bar', () => {
    for (const [e, text] of corpus.filter(([x]) => x === 'unsure')) {
      assert.equal(acted(classifyReply(text)), false, text.slice(0, 70));
    }
  });
});

describe('suggestions, not actions', () => {
  test('a bare "it" is only a suggestion; a yes with a question is only a suggestion', () => {
    for (const text of ['I already submitted it yesterday.', 'Sure, no rush. When do you need it?']) {
      const r = classifyReply(text);
      assert.ok(r.confidence < AUTO_APPLY && r.confidence > 0.5, `${text} -> ${r.label} ${r.confidence}`);
    }
  });
});

describe('cleaning', () => {
  test('quoted history is ignored, so the student\'s own request does not count as the reply', () => {
    // The quoted request contains "could you write" and "grateful"; only "I am unable" should be read.
    const r = classifyReply('I am unable to write this one, sorry.' + Q);
    assert.equal(r.label, 'declined');
  });
  test('cleanReply drops quoted lines, signatures and "sent from" footers', () => {
    const t = cleanReply('Sure.\n\n-- \nDr. Khan\nProfessor\n\n> quoted line');
    assert.equal(t, 'Sure.');
  });
  test('evidence is a short sentence the student can read', () => {
    const r = classifyReply('Hi! I would be happy to write for you. Please send your CV.');
    assert.match(r.evidence, /happy to write/);
    assert.ok(r.evidence.length <= 110);
  });
});
