import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardData } from '../lib/dashboard';
import { localAnalysis } from '../lib/analyze';
import { draftQuestions, report, saveDraft } from '../lib/report';
import type { Project } from '../lib/model';

const draft = 'Build a website with a contact form.';
const analysis = localAnalysis(draft);
const base: Project = { id: 'project', name: 'Acorn', tier: 1, draft, analysis, answers: {} };
const answers = Object.fromEntries(report(base).open.map((f) => [f.label, 'Agreed']));

test('ignore untouched placeholders, include drafts, and never display stale scores', () => {
  const blank = { ...base, draft: ' ', autoName: true, analysis: null };
  assert.deepEqual(dashboardData([blank]).counts, [0, 0, 0, 0]);
  const result = dashboardData([
    { ...blank, draft },
    { ...blank, autoName: false },
    { ...base, draft: 'New brief' },
  ]);
  assert.deepEqual(result.counts, [3, 3, 0, 0]);
  assert.ok(result.entries.every((row) => row.score === null && row.destination === 'brief'));
  assert.equal(result.queue[0].status, 'Brief edited');
});

test('next steps reflect edited form questions without changing readiness', () => {
  const draft = draftQuestions(base);
  const withQuestions = (count: number) => ({
    ...base,
    form: saveDraft(base, { ...draft, questions: draft.questions.slice(0, count) }),
  });
  const { entries } = dashboardData([withQuestions(1), withQuestions(0)]);
  assert.equal(entries[0].action, 'Review 1 follow-up question');
  assert.equal(entries[0].destination, 'questions');
  assert.equal(entries[1].destination, 'report');
  assert.equal(entries[1].score, report(base).score);
});

test('dashboard groups match readiness and prioritize independent feedback', () => {
  const ready = { ...base, answers };
  const waiting = { ...ready, share: 'pending' };
  const mismatch = { ...ready, share: 'replied', client: { tier: 2, answers } };
  const result = dashboardData([base, ready, waiting, mismatch]);
  assert.deepEqual(result.counts, [4, 2, 1, 1]);
  assert.equal(result.entries[0].score, report(base).score);
  assert.equal(result.entries[1].score, 100);
  assert.deepEqual(
    result.queue.map((row) => row.destination),
    ['alignment', 'questions'],
  );
  assert.deepEqual(dashboardData([{ ...mismatch, tier: 2 }]).counts, [1, 0, 0, 1]);
  assert.deepEqual(dashboardData([{ ...mismatch, tier: 2, answers: {} }]).counts, [1, 1, 0, 0]);
});
