import test from 'node:test';
import assert from 'node:assert/strict';
import { localAnalysis } from '../lib/analyze';
import { projectScope, projectTitle, riskList, type Project } from '../lib/model';
import { clientBrief, internalReport } from '../lib/brief';
import { currentDraft, saveDraft, updateScope } from '../lib/report';
import { budgetBelow, estimate, money } from '../lib/scope';

function project(extra = ''): Project {
  const draft = `Company: Pine Ridge\nBuild a mobile app with search and notifications. ${extra}`;
  const analysis = localAnalysis(draft);
  return { id: 'test', name: projectTitle(analysis), draft, analysis, tier: 1, answers: {} };
}

test('brief suggests a title and features, but never a price, delivery estimate or private answers', () => {
  const p = project('Budget ₹75,000. Launch in 2 weeks.');
  p.answers = { 'Business name': 'private', Budget: '₹80000' };
  const scope = projectScope(p);
  assert.equal(p.name, 'Pine Ridge Mobile App');
  assert.equal(scope.brand, 'Pine Ridge');
  assert.equal(scope.currency, 'INR');
  assert.ok(scope.packages[1].features.includes('Search'));
  assert.ok(!JSON.stringify(scope).includes('private'));
  assert.equal(estimate(scope, 1), '');
  assert.ok(!clientBrief(p).includes('Proposed estimate'));
  assert.ok(!riskList(p).some((r) => /estimate|window too short/.test(r.title)));
});

test('currency is inferred from the budget and comparisons respect units, ranges and thresholds', () => {
  for (const [value, currency] of [
    ['Rs. 1.5 lakh', 'INR'],
    ['INR80000', 'INR'],
    ['45,000 JPY', 'JPY'],
    ['£500', 'GBP'],
    ['1,000 dollars', 'USD'],
    ['€500–€2,000', 'EUR'],
    ['CAD 600', 'CAD'],
    ['₹1,20,000', 'INR'],
  ])
    assert.equal(projectScope(project(`Budget: ${value}.`)).currency, currency, value);
  const ambiguous = localAnalysis('Try 3 variations on all 4 pages. Show the top 10 products.');
  assert.equal(ambiguous.findings.find((f) => f.label === 'Budget')?.status, 'Missing');
  assert.ok(budgetBelow('Rs. 1.5 lakh', 160000, 'INR'));
  assert.ok(!budgetBelow('€500–€2,000', 1500, 'EUR'));
  assert.ok(!budgetBelow('at least £900', 1000, 'GBP'));
  assert.ok(!budgetBelow('$500', 9000, 'INR'));
});

test('package edits update risks, comparisons and exported scope for this project only', () => {
  const p = project();
  p.answers = { Budget: '₹8k', Timeline: '1 week' };
  p.scope = projectScope(p);
  p.scope.currency = 'INR';
  p.scope.packages[1] = { name: 'Launch', days: 14, features: ['Notifications'], price: 12000 };
  assert.doesNotMatch(clientBrief(p), /Proposed scope|₹12,000/);
  const text = internalReport(p);
  assert.match(text, /Proposed scope: Launch/);
  assert.match(text, /₹12,000 INR · 14 days/);
  assert.match(text, /- Notifications/);
  const warnings = riskList(p).map((item) => item.title);
  assert.ok(warnings.includes('Launch window too short'));
  assert.ok(warnings.includes('Budget below scope estimate'));
  assert.ok(warnings.includes('Requested features outside the selected scope'));
  assert.equal(projectScope(project()).packages[1].price, null);
});

test('only distinct estimates become form choices, preserving manually edited questions and choices', () => {
  const p = project();
  const scope = projectScope(p);
  scope.currency = 'INR';
  scope.packages[0].price = 0;
  scope.packages[0].days = 1;
  p.scope = scope;
  const draft = currentDraft(p);
  const budget = draft.questions.find((q) => q.source === 'Budget')!;
  assert.deepEqual(budget.choices, []);
  budget.prompt = 'Which amount works?';
  p.form = saveDraft(p, draft);
  const next = structuredClone(scope);
  for (const option of next.packages.slice(1)) Object.assign(option, { price: 50000, days: 14 });
  Object.assign(p, updateScope(p, next));
  const refreshed = currentDraft(p);
  const q = refreshed.questions.find((q) => q.source === 'Budget')!;
  assert.equal(q.prompt, budget.prompt);
  assert.deepEqual(q.choices, [money(0, 'INR'), money(50000, 'INR')]);
  assert.deepEqual(refreshed.questions.find((q) => q.source === 'Timeline')?.choices, [
    '1 day',
    '14 days',
  ]);
  q.choices = ['Need a quote', 'Already approved'];
  p.form = saveDraft(p, refreshed);
  Object.assign(p, updateScope(p, scope));
  assert.deepEqual(
    currentDraft(p).questions.find((q) => q.source === 'Budget')?.choices,
    q.choices,
  );
});
