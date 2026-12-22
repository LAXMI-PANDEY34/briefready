import test from 'node:test';
import assert from 'node:assert/strict';
import { localAnalysis } from '../lib/analyze';
import { changeTask, checklist, checklistText, clientBrief, internalReport } from '../lib/brief';
import {
  acceptDecision,
  detachReview,
  reopenDecision,
  resetDecision,
  resolve,
  riskList,
  type Project,
} from '../lib/model';
import { alignmentFields, currentDraft, report, saveDraft } from '../lib/report';

function project(draft: string): Project {
  return { id: 'test', name: 'North', draft, analysis: localAnalysis(draft), tier: 1, answers: {} };
}

function field(p: Project, label: string) {
  const item = resolve(p).find((f) => f.label === label);
  assert.ok(item, `Missing finding: ${label}`);
  return item;
}

test('client evidence omits unrelated messages between matched phrases', () => {
  const p = project(
    'We supply the photos. Budget $2000. Internal reference ZZ887. Budget $3000. You write the copy.',
  );
  const client = clientBrief(p);
  assert.doesNotMatch(client, /ZZ887/);
  assert.match(client, /We supply the photos” … “You write the copy/);
  assert.match(client, /\$2000” … “\$3000/);
  assert.match(internalReport(p), /ZZ887/);
});

test('Hinglish exclusions and tentative multilingual answers never create tasks', () => {
  const p = project('Website chahiye. Login nhi chahiye.');
  assert.deepEqual(acceptDecision(p, 'Accounts', 'Yes'), {});
  assert.deepEqual(acceptDecision(p, 'Accounts', 'हाँ'), {});
  assert.deepEqual(acceptDecision(p, 'Budget', 'no sé'), {});
  assert.deepEqual(acceptDecision(p, 'Budget', 'करीब ३०,००० रुपये'), {});
  assert.doesNotMatch(
    checklistText({ ...p, ...acceptDecision(p, 'Accounts', 'Login nhi chahiye') }),
    /login/i,
  );
});

test('placeholders never confirm missing work, even in saved answers', () => {
  const p = project('Can you help with our launch?');
  for (const value of [
    '',
    '  ',
    '???',
    'T.B.D.',
    'Not yet decided',
    'To be confirmed',
    'maybe a poster',
    'ASAP',
  ]) {
    assert.deepEqual(acceptDecision(p, 'Deliverable', value), {}, value);
    const saved = { ...p, answers: { Deliverable: value } };
    assert.equal(field(saved, 'Deliverable').decision, undefined, value);
    assert.equal(report(saved).score, 0, value);
    assert.equal(checklistText(saved), 'To be confirmed');
    assert.match(clientBrief(saved), /None confirmed yet\.[\s\S]*Deliverable: To be confirmed/);
  }
});

test('notes are private until accepted; reopening and resetting preserve the original evidence', () => {
  const source = project('Build a website with a blog.');
  let p: Project = { ...source, notes: { Blog: 'Weekly journal', Budget: 'Private ceiling' } };
  assert.deepEqual(report(p), report(source));
  assert.equal(clientBrief(p), clientBrief(source));

  p = { ...p, ...acceptDecision(p, 'Blog', '  Weekly journal  ') };
  assert.deepEqual(p.notes, { Budget: 'Private ceiling' });
  assert.equal(field(p, 'Blog').decision, 'Weekly journal');
  assert.match(clientBrief(p), /Blog: Weekly journal \(manually confirmed\)/);
  assert.deepEqual(acceptDecision(p, 'Blog', 'TBD'), {});

  p = { ...p, ...reopenDecision(p, 'Blog') };
  p = { ...p, ...reopenDecision(p, 'Blog') };
  assert.deepEqual(p.reopen, ['Blog']);
  assert.equal(p.answers.Blog, undefined);
  assert.equal(field(p, 'Blog').current, 'Unclear');
  assert.ok(report(p).score < report(source).score);
  assert.ok(currentDraft(p).questions.some((q) => q.source === 'Blog'));
  assert.ok(!checklist(p).some((t) => t.id === 'Blog'));
  assert.match(clientBrief(p), /Blog: To be confirmed \(source: “blog”\)/);
  assert.doesNotMatch(clientBrief(p), /Weekly journal|Private ceiling/);

  const accepted = { ...p, ...acceptDecision(p, 'Blog', 'Yes') };
  assert.deepEqual(accepted.reopen, []);
  assert.match(checklistText(accepted), /- \[ \] Blog \(manual\)/);
  const reset = { ...p, ...resetDecision(p, 'Blog') };
  assert.deepEqual(report(reset), report(source));
  assert.equal(clientBrief(reset), clientBrief(source));
});

test('a reply does not automatically reconfirm a source-backed finding, even when it matches', () => {
  const p = project('Build a website with a blog.');
  p.client = { tier: 1, answers: { Blog: 'blog' } };
  assert.equal(field(p, 'Blog').current, 'Unclear');
  assert.equal(checklistText(p), '- [ ] website');
  const accepted = { ...p, ...acceptDecision(p, 'Blog', 'blog') };
  assert.equal(checklistText(accepted), '- [ ] website\n- [ ] blog (manual)');
  const reopened = { ...accepted, ...reopenDecision(accepted, 'Blog') };
  assert.equal(field(reopened, 'Blog').reply, 'blog');
  assert.equal(field(reopened, 'Blog').resolved, false);
});

test('matching replies require acceptance; a later conflict suspends the decision and its task', () => {
  let p: Project = {
    ...project('Maybe add a gallery.'),
    expectations: { Gallery: 'Photo wall' },
    client: { tier: 1, answers: { Gallery: '  photo wall  ' } },
  };
  assert.equal(field(p, 'Gallery').conflict, false);
  assert.equal(field(p, 'Gallery').resolved, false);
  assert.doesNotMatch(clientBrief(p), /photo wall/i);
  p = { ...p, ...acceptDecision(p, 'Gallery', 'Photo wall') };
  assert.equal(field(p, 'Gallery').resolved, true);
  assert.equal(checklistText(p), '- [ ] Photo wall (manual)');
  const score = report(p).score;

  p = { ...p, client: { tier: 1, answers: { Gallery: 'Slideshow' } } };
  assert.equal(field(p, 'Gallery').conflict, true);
  assert.ok(report(p).score < score);
  assert.equal(checklistText(p), 'To be confirmed');
  assert.doesNotMatch(clientBrief(p), /Photo wall|Slideshow/);
  assert.equal(currentDraft(p).questions.find((q) => q.source === 'Gallery')?.priority, 'High');
  assert.ok(riskList(p).some((r) => r.title === 'Gallery mismatch' && r.level === 'High'));

  p = { ...p, ...acceptDecision(p, 'Gallery', 'Slideshow') };
  assert.equal(field(p, 'Gallery').conflict, false);
  assert.equal(p.expectations?.Gallery, 'Photo wall');
  assert.equal(report(p).score, score);
  assert.equal(checklistText(p), '- [ ] Slideshow (manual)');
});

test('saving while a question is resolved preserves edits, deletions and custom prompts on reopen', () => {
  let p = project('We need a website.');
  const draft = currentDraft(p);
  const budget = draft.questions.find((q) => q.source === 'Budget')!;
  const edited = {
    ...budget,
    prompt: 'Approved spend?',
    choices: ['Small', 'Large'],
    required: false,
  };
  const custom = { id: 'handoff', prompt: 'Who signs off?', choices: [], required: true };
  p.form = saveDraft(p, { title: 'Launch questions', questions: [edited, custom] });
  p = { ...p, ...acceptDecision(p, 'Budget', 'Small') };
  assert.deepEqual(
    currentDraft(p).questions.map((q) => q.id),
    ['handoff'],
  );
  p.form = saveDraft(p, currentDraft(p));
  p = { ...p, ...reopenDecision(p, 'Budget') };
  p = { ...p, ...reopenDecision(p, 'Project type') };
  const restored = currentDraft(p);
  assert.equal(restored.title, 'Launch questions');
  assert.deepEqual(
    restored.questions.map((q) => q.id),
    ['handoff', budget.id, 'finding:Project type'],
  );
  assert.deepEqual(restored.questions[1], edited);
  assert.ok(report(p).open.some((f) => f.label === 'Timeline'));
  assert.match(clientBrief(p), /Approved spend\? \(optional\)\n• Small\n• Large/);
  assert.doesNotMatch(clientBrief(p), /What is the agreed launch date/);
});

test('alignment uses sent wording and choices with live decisions until the share is detached', () => {
  let p = project('Build a website.');
  const draft = currentDraft(p);
  const budget = draft.questions.find((q) => q.source === 'Budget')!;
  const timeline = draft.questions.find((q) => q.source === 'Timeline')!;
  p.form = saveDraft(p, {
    title: 'Updated questions',
    questions: [
      { ...timeline, prompt: 'New launch window?', choices: ['Spring', 'Fall'] },
      { ...budget, prompt: '  ' },
      { id: 'extra', prompt: 'Anything else?', required: false, choices: [] },
    ],
  });
  assert.deepEqual(
    alignmentFields(p).map((f) => f.label),
    ['Timeline'],
  );
  assert.doesNotMatch(clientBrief(p), /What budget|3\. Anything else/);
  assert.match(clientBrief(p), /2\. Anything else\? \(optional\)/);

  const sent = { label: 'Budget', question: 'Original ceiling?', choices: ['500', '900'] };
  p = {
    ...p,
    share: 'review-link',
    sharedQuestions: [sent],
    client: { tier: 1, answers: { Budget: '900' } },
    ...acceptDecision(p, 'Budget', '900'),
  };
  assert.deepEqual(alignmentFields(p), [{ ...field(p, 'Budget'), ...sent }]);
  assert.equal(alignmentFields(p)[0].resolved, true);
  assert.ok(!currentDraft(p).questions.some((q) => q.source === 'Budget'));
  assert.deepEqual(alignmentFields({ ...p, omitted: ['Budget'] }), []);
  p = { ...p, ...detachReview(p) };
  assert.equal(p.client, undefined);
  assert.deepEqual(
    alignmentFields(p).map(({ question, choices }) => ({ question, choices })),
    [{ question: 'New launch window?', choices: ['Spring', 'Fall'] }],
  );
});

test('confirmed exclusions and non-delivery terms do not become work', () => {
  let p = project('Create a logo and brand guide. No social posts. Budget is $900. Two revisions.');
  p = { ...p, ...acceptDecision(p, 'Social posts', 'Out of scope') };
  assert.match(clientBrief(p), /Social posts: Out of scope \(manually confirmed\)/);
  assert.deepEqual(
    checklist(p).map((t) => t.id),
    ['Logo design', 'Brand guide'],
  );
  assert.equal(checklistText(p), '- [ ] logo\n- [ ] brand guide');
  p.omitted = ['Brand guide'];
  assert.equal(checklistText(p), '- [ ] logo');
  assert.doesNotMatch(clientBrief(p), /brand guide/i);
});

test('an ambiguous yes or negative reply to an exclusion cannot create a task', () => {
  const source = project('Build a website. No payments.');
  for (const answer of ['Yes', 'No', 'Skip payments', 'Leave out checkout', 'Exclude payments']) {
    const p = { ...source, ...acceptDecision(source, 'Payments', answer) };
    assert.doesNotMatch(report(p).overview, /payments/i);
    assert.equal(checklistText(p), '- [ ] website');
  }
  assert.match(
    checklistText({ ...source, ...acceptDecision(source, 'Payments', 'Include payments') }),
    /Include payments/,
  );
});

test('generated task edits and removals apply only to the underlying confirmed value', () => {
  let p = project('Build a landing page.');
  p = { ...p, ...changeTask(p, checklist(p)[0], { text: 'Launch page' }) };
  p = { ...p, ...changeTask(p, checklist(p)[0], { done: true }) };
  assert.equal(checklistText(p), '- [x] Launch page (manual)');
  p = { ...p, ...changeTask(p, checklist(p)[0], { removed: true }) };
  assert.equal(checklistText(p), 'To be confirmed');
  assert.match(clientBrief(p), /Project type: “landing page”/);
  p = { ...p, ...acceptDecision(p, 'Project type', 'Mobile app') };
  assert.equal(checklistText(p), '- [ ] Mobile app (manual)');
  p = { ...p, ...changeTask(p, checklist(p)[0], { done: true }) };
  assert.equal(checklistText(p), '- [x] Mobile app (manual)');
});

test('custom deliverables can be edited, checked and removed independently of decisions', () => {
  let p = project('Help with a launch.');
  p = { ...p, ...acceptDecision(p, 'Deliverable', 'Printed invitations') };
  p.extras = [
    { id: 'proof', text: 'Proof', done: false },
    { id: 'files', text: 'Source files', done: false },
  ];
  const score = report(p).score;
  p = { ...p, ...changeTask(p, checklist(p)[1], { text: 'Color proof' }) };
  p = { ...p, ...changeTask(p, checklist(p)[1], { done: true }) };
  assert.match(clientBrief(p), /- \[x\] Color proof \(manual\)/);
  p = { ...p, ...changeTask(p, checklist(p)[1], { removed: true }) };
  assert.deepEqual(p.extras, [{ id: 'files', text: 'Source files', done: false }]);
  assert.equal(checklistText(p), '- [ ] Printed invitations (manual)\n- [ ] Source files (manual)');
  assert.equal(report(p).score, score);
});

test('client export omits raw chat, private notes, expectations, replies, proposed scope and risks', () => {
  const p: Project = {
    ...project('Reference: REF-774. Build a website.'),
    summary: 'Launch the new storefront.',
    notes: { Budget: 'Reserve for overruns' },
    expectations: { Budget: '$6420' },
    client: { tier: 2, answers: { Budget: '$3810' } },
  };
  const client = clientBrief(p);
  assert.match(client, /## Project summary \(edited\)\nLaunch the new storefront\./);
  assert.match(client, /Budget: To be confirmed/);
  assert.doesNotMatch(
    client,
    /REF-774|Reserve for overruns|6420|3810|Internal notes|Proposed scope|Pre-mortem|mismatch/,
  );
  const internal = internalReport(p);
  assert.ok(internal.startsWith(`${client}\n\n---\n\n## Internal notes — do not forward`));
  assert.ok(internal.includes(p.draft));
  assert.match(internal, /## Proposed scope: Standard/);
  assert.match(internal, /## Client feedback[\s\S]*Budget: \$3810/);
  assert.match(internal, /## Pre-mortem[\s\S]*Budget mismatch/);
});
