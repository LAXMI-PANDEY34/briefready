import test from 'node:test';
import assert from 'node:assert/strict';
import { localAnalysis } from '../lib/analyze';
import { examples, Project } from '../lib/model';
import { currentDraft, formError, report, saveDraft } from '../lib/report';
import { appsScript, createForm, formRequests, IncompleteForm } from '../lib/google-forms';

const project: Project = {
  id: 'sample',
  name: 'Bakery',
  draft: examples[0].text,
  analysis: localAnalysis(examples[0].text),
  tier: 1,
  answers: {},
};

test('ignore punctuation and dangling conjunctions in evidence', () => {
  const { findings } = localAnalysis('Our budget is ₹70,000. Make it modern and launch soon!');
  assert.equal(findings.find((f) => f.label === 'Budget')?.quote, '₹70,000');
  assert.equal(findings.find((f) => f.label === 'Visual style')?.quote, 'modern');
});

test('ignore copied timestamps and do not use template brands as evidence', () => {
  for (const message of [
    '[11:30 AM, 12/04/2026] Client: We need a website.',
    'Date: July 20, 2026\nWe need an app.',
  ]) {
    const analysis = localAnalysis(message);
    assert.equal(analysis.findings.find((f) => f.label === 'Timeline')?.status, 'Missing');
    assert.ok(!report({ ...project, analysis }).overview.includes(analysis.brand));
  }
});

test('draft reflects open findings, retains edits and respects removed questions', () => {
  const draft = currentDraft(project);
  assert.equal(draft.questions.length, report(project).open.length);
  assert.ok(!draft.questions.some((q) => q.source === 'Project type'));
  const style = draft.questions.find((q) => q.source === 'Visual style')!;
  style.prompt = 'Preferred style?';
  draft.questions = [style, ...draft.questions.filter((q) => q !== style).slice(1)];
  const p = { ...project, form: saveDraft(project, draft) };
  assert.deepEqual(currentDraft(p), draft);
  assert.ok(
    !currentDraft({ ...p, answers: { 'Visual style': 'Minimal' } }).questions.some(
      (q) => q.prompt === 'Preferred style?',
    ),
  );
  assert.ok(!appsScript(draft).includes(project.draft));
  assert.match(appsScript(draft), /Preferred style/);
  const requests = formRequests(draft);
  const first = requests[0].createItem.item.questionItem.question;
  assert.ok('choiceQuestion' in first && first.choiceQuestion.type === 'RADIO');
  assert.ok(requests.some((r) => 'textQuestion' in r.createItem.item.questionItem.question));
  draft.questions[0].choices = ['Yes', ' yes'];
  assert.ok(formError(draft));
});

test('Google API publishes only after approved items are added, with a recoverable edit link on failure', async (t) => {
  const draft = currentDraft(project);
  const calls: string[] = [];
  let fail = false;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(url.split('/forms').at(-1)!);
    if (init.body) assert.ok(!String(init.body).includes('Hey! I need'));
    if (url.endsWith(':batchUpdate') && fail) return Response.json({}, { status: 403 });
    return Response.json({
      formId: 'sample',
      responderUri: 'https://docs.google.com/forms/respond',
    });
  });
  await assert.rejects(createForm({ ...draft, questions: [] }, 'test'));
  assert.equal(calls.length, 0);
  const form = await createForm(draft, 'test');
  assert.equal(form.responseUrl, 'https://docs.google.com/forms/respond');
  assert.deepEqual(calls, [
    '?unpublished=true',
    '/sample:batchUpdate',
    '/sample:setPublishSettings',
    '/sample',
  ]);
  fail = true;
  await assert.rejects(createForm(draft, 'test'), IncompleteForm);
  assert.equal(calls.at(-1), '/sample:batchUpdate');
});
