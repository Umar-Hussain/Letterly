// Email sync: which email headers change which requests, and when the student is asked instead.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { planMailSync, decideReply, localDay, mentionsProgram } from '../src/lib/mailsync.js';
import { classifyReply } from '../src/lib/replyparser.js';

// Noon local time on a given day, so the local date never shifts with the time zone.
const at = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const out = (id, day, to, subject = '') => ({ id, ts: at(day), direction: 'out', from: 'me@example.com', to: [to], subject });
const inn = (id, day, from, subject = '', snippet = '') => ({ id, ts: at(day), direction: 'in', from, to: ['me@example.com'], subject, snippet });

const khan = { id: 'khan', name: 'Sana Khan', email: 'Sana.Khan@nu.edu.pk' };
const okafor = { id: 'ok', name: 'Daniel Okafor', email: 'd.okafor@nu.edu.pk' };
const toronto = { id: 'to', university: 'University of Toronto', program: 'MSc Computer Science' };
const delft = { id: 'de', university: 'TU Delft', program: 'MSc Interaction Design' };
const req = (id, recommenderId, applicationId, status, extra = {}) => ({
  id, recommenderId, applicationId, status, askedOn: '', repliedOn: '', followUps: [], createdOn: '2026-11-01', ...extra,
});
const base = { recommenders: [khan, okafor], applications: [toronto, delft] };

describe('sent emails', () => {
  test('an email to a recommender marks their only unasked request as asked, on the day it was sent', () => {
    const r = planMailSync({ ...base, requests: [req('r1', 'khan', 'to', 'not_asked')], messages: [out('m1', '2026-11-20', 'sana.khan@nu.edu.pk')] });
    assert.deepEqual(r.auto, [{ requestId: 'r1', kind: 'asked', on: '2026-11-20', mailId: 'm1' }]);
    assert.equal(r.review.length, 0);
  });

  test('address matching ignores capital letters', () => {
    const r = planMailSync({ ...base, requests: [req('r1', 'khan', 'to', 'not_asked')], messages: [out('m1', '2026-11-20', 'SANA.KHAN@NU.EDU.PK')] });
    assert.equal(r.auto.length, 1);
  });

  test('with two unasked requests, the subject line picks the right one', () => {
    const requests = [req('r1', 'khan', 'to', 'not_asked'), req('r2', 'khan', 'de', 'not_asked')];
    const r = planMailSync({ ...base, requests, messages: [out('m1', '2026-11-20', 'sana.khan@nu.edu.pk', 'Recommendation letter for TU Delft')] });
    assert.deepEqual(r.auto.map((a) => a.requestId), ['r2']);
  });

  test('with two unasked requests and no clue in the subject, the student is asked which', () => {
    const requests = [req('r1', 'khan', 'to', 'not_asked'), req('r2', 'khan', 'de', 'not_asked')];
    const r = planMailSync({ ...base, requests, messages: [out('m1', '2026-11-20', 'sana.khan@nu.edu.pk', 'Quick question')] });
    assert.equal(r.auto.length, 0);
    assert.equal(r.review[0].type, 'which');
    assert.deepEqual(r.review[0].requestIds, ['r1', 'r2']);
  });

  test('an email sent before the request was added is ignored', () => {
    const r = planMailSync({ ...base, requests: [req('r1', 'khan', 'to', 'not_asked', { createdOn: '2026-11-25' })], messages: [out('m1', '2026-11-20', 'sana.khan@nu.edu.pk')] });
    assert.equal(r.auto.length, 0);
    assert.equal(r.review.length, 0);
  });

  test('a later email to someone who was already asked is logged as a follow-up', () => {
    const requests = [req('r1', 'khan', 'to', 'asked', { askedOn: '2026-11-20' })];
    const r = planMailSync({ ...base, requests, messages: [out('m1', '2026-11-28', 'sana.khan@nu.edu.pk')] });
    assert.deepEqual(r.auto, [{ requestId: 'r1', kind: 'followup', on: '2026-11-28', mailId: 'm1' }]);
  });

  test('an email on the same day as the request is not also counted as a follow-up', () => {
    const requests = [req('r1', 'khan', 'to', 'asked', { askedOn: '2026-11-20' })];
    const r = planMailSync({ ...base, requests, messages: [out('m1', '2026-11-20', 'sana.khan@nu.edu.pk')] });
    assert.equal(r.auto.length, 0);
  });

  test('the same email is not applied twice once it has been recorded', () => {
    const requests = [req('r1', 'khan', 'to', 'reminded', { askedOn: '2026-11-20', followUps: [{ on: '2026-11-28' }] })];
    const r = planMailSync({ ...base, requests, messages: [out('m1', '2026-11-28', 'sana.khan@nu.edu.pk')] });
    assert.equal(r.auto.length, 0);
  });

  test('an ask and a later nudge in one batch are both picked up, in order', () => {
    const r = planMailSync({
      ...base, requests: [req('r1', 'khan', 'to', 'not_asked')],
      messages: [out('m2', '2026-11-28', 'sana.khan@nu.edu.pk'), out('m1', '2026-11-20', 'sana.khan@nu.edu.pk')],
    });
    assert.deepEqual(r.auto.map((a) => [a.kind, a.on]), [['asked', '2026-11-20'], ['followup', '2026-11-28']]);
  });

  test('requests that are agreed, submitted or declined are left alone', () => {
    const requests = ['agreed', 'submitted', 'declined'].map((s, i) => req(`r${i}`, 'khan', 'to', s, { askedOn: '2026-11-10' }));
    const r = planMailSync({ ...base, requests, messages: [out('m1', '2026-11-28', 'sana.khan@nu.edu.pk')] });
    assert.equal(r.auto.length, 0);
  });

  test('emails to people who are not recommenders are ignored', () => {
    const r = planMailSync({ ...base, requests: [req('r1', 'khan', 'to', 'not_asked')], messages: [out('m1', '2026-11-20', 'someone.else@example.com')] });
    assert.equal(r.auto.length, 0);
  });
});

describe('replies', () => {
  const asked = [req('r1', 'khan', 'to', 'asked', { askedOn: '2026-11-20' })];

  test('a reply to a waiting request asks the student what was said, and changes nothing by itself', () => {
    const r = planMailSync({ ...base, requests: asked, messages: [inn('m1', '2026-11-23', 'sana.khan@nu.edu.pk', 'Re: letter', 'Happy to help')] });
    assert.equal(r.auto.length, 0);
    assert.equal(r.review.length, 1);
    assert.equal(r.review[0].type, 'replied');
    assert.equal(r.review[0].snippet, 'Happy to help');
    assert.deepEqual(r.review[0].requestIds, ['r1']);
  });

  test('a reply that came before the request was sent is not treated as an answer', () => {
    const r = planMailSync({ ...base, requests: asked, messages: [inn('m1', '2026-11-15', 'sana.khan@nu.edu.pk')] });
    assert.equal(r.review.length, 0);
  });

  test('once the student has recorded the reply, it stops showing', () => {
    const requests = [req('r1', 'khan', 'to', 'asked', { askedOn: '2026-11-20', repliedOn: '2026-11-23' })];
    const r = planMailSync({ ...base, requests, messages: [inn('m1', '2026-11-23', 'sana.khan@nu.edu.pk')] });
    assert.equal(r.review.length, 0);
  });

  test('a dismissed reply does not come back', () => {
    const r = planMailSync({ ...base, requests: asked, messages: [inn('m1', '2026-11-23', 'sana.khan@nu.edu.pk')], dismissed: [`replied:khan:m1`] });
    assert.equal(r.review.length, 0);
  });

  test('replying to the professor after they answered is not logged as a nudge', () => {
    const r = planMailSync({
      ...base, requests: asked,
      messages: [inn('m1', '2026-11-23', 'sana.khan@nu.edu.pk', 'Re: letter'), out('m2', '2026-11-24', 'sana.khan@nu.edu.pk', 'Thank you!')],
    });
    assert.equal(r.auto.length, 0);
    assert.equal(r.review.length, 1);
  });

  test('after a reply is dealt with, a later email counts as a follow-up again', () => {
    const requests = [req('r1', 'khan', 'to', 'asked', { askedOn: '2026-11-20', repliedOn: '2026-11-23' })];
    const r = planMailSync({
      ...base, requests,
      messages: [inn('m1', '2026-11-23', 'sana.khan@nu.edu.pk'), out('m2', '2026-12-01', 'sana.khan@nu.edu.pk')],
    });
    assert.deepEqual(r.auto.map((a) => a.kind), ['followup']);
  });

  test('a reply from an agreed recommender is only looked at for "submitted"', () => {
    const requests = [req('r1', 'khan', 'to', 'agreed', { askedOn: '2026-11-20', agreedOn: '2026-11-21', repliedOn: '2026-11-21' })];
    const r = planMailSync({ ...base, requests, messages: [inn('m1', '2026-11-25', 'sana.khan@nu.edu.pk')] });
    assert.equal(r.review.length, 1);
    assert.deepEqual(r.review[0].requestIds, []);
    assert.deepEqual(r.review[0].agreedIds, ['r1']);
  });
});

describe('deciding what a reply means', () => {
  const requests = [req('r1', 'khan', 'to', 'asked', { askedOn: '2026-11-20' }), req('r2', 'khan', 'de', 'asked', { askedOn: '2026-11-20' })];
  const run = (text, subject = 'Re: letter', reqs = requests) => {
    const plan = planMailSync({ ...base, requests: reqs, messages: [inn('m1', '2026-11-23', 'sana.khan@nu.edu.pk', subject, text)] });
    const item = plan.review[0];
    return decideReply(item, classifyReply(text, subject), { requests: reqs, applications: base.applications, text });
  };

  test('a clear yes is applied to every waiting letter, with the sentence that justified it', () => {
    const d = run('I would be happy to write letters for you. Please send your CV.');
    assert.equal(d.action, 'apply');
    assert.equal(d.status, 'agreed');
    assert.deepEqual(d.requestIds, ['r1', 'r2']);
    assert.match(d.evidence, /happy to write/);
  });

  test('a clear no is applied', () => {
    const d = run('Unfortunately I am unable to write a letter for you this term.');
    assert.equal(d.action, 'apply');
    assert.equal(d.status, 'declined');
  });

  test('a reply that names only one of several programs is not applied to all of them', () => {
    const d = run('I am happy to write for Toronto.');
    assert.equal(d.action, 'ask');
    assert.equal(d.suggest.choice, 'agreed');
    assert.equal(d.suggest.scoped, true);
  });

  test('a reply that names every program is applied to all', () => {
    const d = run('I would be glad to write for both Toronto and TU Delft.');
    assert.equal(d.action, 'apply');
  });

  test('a hedged or mixed reply asks the student, and never applies', () => {
    for (const text of ['I would be happy to, but I am away until the 10th.', 'Let me check my calendar.', 'Thanks!']) {
      assert.notEqual(run(text).action, 'apply', text);
    }
  });

  test('a question is offered as a suggestion', () => {
    const d = run('Which program is this for, and what is the deadline?');
    assert.equal(d.action, 'ask');
    assert.equal(d.suggest.choice, 'question');
  });

  test('an automatic reply is ignored', () => {
    assert.equal(run('I am out of the office until 5 December.', 'Automatic reply: letter').action, 'ignore');
  });

  test('"I have submitted the letter" closes both waiting and agreed letters', () => {
    const reqs = [req('r1', 'khan', 'to', 'agreed', { askedOn: '2026-11-10', agreedOn: '2026-11-12', repliedOn: '2026-11-12' }), req('r2', 'khan', 'de', 'asked', { askedOn: '2026-11-20' })];
    const d = run('I have submitted the letter through the portal.', 'Re: letter', reqs);
    assert.equal(d.action, 'apply');
    assert.equal(d.status, 'submitted');
    assert.deepEqual(d.requestIds.sort(), ['r1', 'r2']);
  });

  test('a reply to an agreed letter that is not about submitting is ignored', () => {
    const reqs = [req('r1', 'khan', 'to', 'agreed', { askedOn: '2026-11-10', agreedOn: '2026-11-12', repliedOn: '2026-11-12' })];
    assert.equal(run('Sounds good, talk soon!', 'Re: letter', reqs).action, 'ignore');
  });
});

describe('helpers', () => {
  test('localDay gives the local calendar date', () => {
    assert.equal(localDay(new Date(2026, 10, 29, 23, 59).getTime()), '2026-11-29');
  });
  test('mentionsProgram finds the university but not generic words', () => {
    assert.equal(mentionsProgram('Letter for Toronto', toronto), true);
    assert.equal(mentionsProgram('Letter for the university', toronto), false);
    assert.equal(mentionsProgram('', toronto), false);
  });
});
