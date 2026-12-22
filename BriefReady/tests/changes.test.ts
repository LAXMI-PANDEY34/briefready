import assert from 'node:assert/strict';
import test from 'node:test';
import { localAnalysis } from '../lib/analyze';
import { changeTask, checklist, clientBrief } from '../lib/brief';
import { asMessage, changeNote, compareScope, followUpVersion } from '../lib/changes';
import { type Project, resolve, acceptDecision } from '../lib/model';
import { report } from '../lib/report';
import { closeSignoff, finalBrief, receipt, signoffStatus } from '../lib/signoff';

const project: Project = {
  ...asMessage(localAnalysis('Build a 5-page website with a contact form. Budget ₹30,000.')),
  name: 'Studio',
  id: 'first',
  notes: { Budget: 'private note' },
  expectations: { Budget: 'private estimate' },
};
const message = localAnalysis('Make it 8 pages. Add online booking. No blog.');
test('incremental comparison flags additions and exclusions without cancelling unmentioned work', () => {
  const changes = compareScope(project, asMessage(message), true);
  assert.equal(changes.find((c) => c.label === 'Booking')?.type, 'Additional work');
  assert.equal(changes.find((c) => c.label === 'Blog')?.type, 'Exclusion');
  assert.equal(changes.find((c) => c.label === 'Page count')?.before, '5-page');
  assert.equal(
    changes.some((c) => c.type === 'Not restated'),
    false,
  );
  assert.doesNotMatch(changeNote(changes), /private|Budget:/);
  assert.equal(
    compareScope(project, asMessage(localAnalysis('5 pages, budget ₹30000')), true).length,
    0,
  );
  assert.ok(
    compareScope(project, asMessage(message)).some(
      (c) => c.label === 'Budget' && c.type === 'Not restated',
    ),
  );
});
test('proposals preserve source offsets and previous versions; agreement is explicit', () => {
  const base = {
    ...project,
    answers: { 'Page count': '6 pages', Budget: '₹25,000' },
    share: 'old',
  };
  const [next, old] = followUpVersion(base, message, 'next');
  assert.deepEqual(old, base);
  assert.equal(next.previousId, base.id);
  assert.equal(next.share, undefined);
  assert.equal(next.answers.Budget, '₹25,000');
  assert.ok(!next.answers['Page count']);
  for (const f of resolve(next).filter((f) => f.quote)) {
    assert.equal(next.draft.slice(f.start, f.start + f.quote.length), f.quote);
    if (['Page count', 'Booking', 'Blog'].includes(f.label)) assert.equal(f.current, 'Unclear');
  }
  assert.ok(!checklist(next).some((t) => t.id === 'Booking'));
  assert.ok(
    checklist({ ...next, ...acceptDecision(next, 'Booking', 'Include booking') }).some(
      (t) => t.id === 'Booking',
    ),
  );
  assert.doesNotMatch(clientBrief(next), /private/);
  assert.throws(() => followUpVersion(base, { ...message, text: 'x'.repeat(3000) }, 'x'), /long/);
  const many = Array.from({ length: 50 }, (_, i) => ({
    ...message.findings[0],
    label: `Item ${i}`,
  }));
  assert.throws(() => followUpVersion({ ...base, additions: many }, message, 'x'), /50/);
});
test('unapproved replies, including disputed earlier decisions, stay unresolved when links are left behind', () => {
  const base = {
    ...project,
    answers: { Budget: '₹30,000' },
    client: { tier: 1, answers: { Budget: '₹90,000' } },
  };
  const [next] = followUpVersion(base, message, 'next');
  assert.ok(report(next).open.some((f) => f.label === 'Budget'));
  assert.doesNotMatch(changeNote(compareScope(base, next)), /90,000|private/);
});
const complete = {
  ...project,
  answers: {
    Pages: 'Home, About, Work, Services, Contact',
    Timeline: '12 October',
    'Acceptance criteria': 'Form submits',
    'Content owner': 'Client',
  },
};
test('changing the count reopens the previous list of pages', () => {
  const [next] = followUpVersion(complete, message, 'next');
  assert.ok(report(next).open.some((f) => f.label === 'Pages'));
  assert.ok(!checklist(next).some((t) => t.id === 'Pages'));
});
const approval = { name: 'Alex', approvedAt: '2026-01-02T00:00:00.000Z' };
const signed = {
  ...complete,
  signoff: {
    text: finalBrief(complete),
    id: 'approval',
    replyToken: 'secret1',
    ownerToken: 'secret2',
    expiresAt: '2026-02-01T00:00:00.000Z',
    approval,
  },
};
test('final snapshot excludes private context and is gated on confirmed outputs and closed decisions', () => {
  assert.equal(finalBrief(project), '');
  assert.equal(
    finalBrief({
      ...complete,
      answers: { ...complete.answers, Budget: 'around ₹30,000' },
      reopen: ['Budget'],
    }),
    '',
  );
  assert.equal(finalBrief({ ...complete, omitted: ['Project type', 'Contact form', 'Pages'] }), '');
  assert.match(finalBrief(complete), /Confirmed requirements/);
  assert.doesNotMatch(finalBrief(complete), /private|Build a 5-page website with|secret/);
});
test('approval covers immutable text but not delivery progress; revocation keeps only the receipt', () => {
  const task = checklist(signed)[0];
  const delivered = { ...signed, ...changeTask(signed, task, { done: true }) };
  assert.equal(signoffStatus(delivered), 'Brief approved');
  assert.equal(compareScope(signed, delivered).length, 0);
  const edited = { ...signed, ...changeTask(signed, task, { text: 'Edited deliverable' }) };
  assert.equal(signoffStatus(edited), 'Earlier sign-off');
  assert.equal(compareScope(signed, edited)[0].after, 'Edited deliverable');
  const archived = closeSignoff(edited);
  assert.equal(archived.signoff, undefined);
  assert.doesNotMatch(JSON.stringify(archived), /secret|Edited deliverable/);
  assert.equal(archived.receipts![0].text, finalBrief(complete));
  assert.match(receipt(archived.receipts![0].text, approval), /Approved by Alex/);
  assert.deepEqual(
    closeSignoff({ ...signed, signoff: { ...signed.signoff, approval: undefined } }),
    { signoff: undefined },
  );
});
