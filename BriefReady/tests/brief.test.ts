import test from 'node:test';
import assert from 'node:assert/strict';
import { localAnalysis, mergeModel } from '../lib/analyze';
import { examples, Project, projectScope, resolve, riskList, features, types } from '../lib/model';

const text = examples[0].text;
const analysis = localAnalysis(text);
const project: Project = { id: 'test', name: 'test', draft: text, analysis, tier: 1, answers: {} };

test('sample briefs produce distinct mockups', () => {
  assert.deepEqual(
    examples.map((e) => localAnalysis(e.text).kind),
    ['bakery', 'shop', 'studio', 'portfolio', 'cafe'],
  );
  assert.equal(localAnalysis('We need a dental clinic booking app for appointments').kind, 'services');
  assert.equal(localAnalysis('I want an ecommerce app with a cart for my bakery.').kind, 'bakery');
  assert.equal(localAnalysis('Make a restaurant website for pizza deliveries.').kind, 'dining');
  for (const type of types)
    assert.deepEqual(
      [0, 1, 2].map((t) => features(type, t).length),
      [3, 5, 7],
    );
});
test('local findings are exact substrings and tentative requirements stay open', () => {
  for (const { text } of examples)
    for (const f of localAnalysis(text).findings) {
      if (f.status === 'Missing') {
        assert.equal(f.start, -1);
        assert.equal(f.quote, '');
        continue;
      }
      assert.ok(f.quote.length);
      assert.equal(text.slice(f.start, f.start + f.quote.length), f.quote);
    }
  assert.equal(resolve(project).filter((f) => f.resolved).length, 5);
  const negative = localAnalysis('A website without online payments. Delivery is optional.');
  for (const label of ['Delivery', 'Payments'])
    assert.equal(negative.findings.find((f) => f.label === label)?.status, 'Unclear');
});
test('unverified AI claims do not reach the brief', () => {
  const out = mergeModel(analysis, {
    kind: 'bakery',
    brand: 'Not in text',
    items: [
      { label: 'Budget', quote: '$9000', status: 'Confirmed', question: '' },
      { label: 'Industry', quote: 'bakery', status: 'Confirmed', question: '' },
    ],
  });
  assert.equal(out.brand, 'Crumb & Co.');
  assert.equal(out.findings.find((f) => f.label === 'Budget')?.status, 'Missing');
  assert.equal(out.findings.find((f) => f.label === 'Industry')?.start, text.indexOf('bakery'));
});
test('conflicts reduce readiness and drive specific pre-mortem warnings', () => {
  const scope = projectScope(project);
  scope.packages[1].price = 2000;
  scope.packages[1].days = 21;
  const p = {
    ...project,
    scope,
    answers: { Budget: '$3,000' },
    client: { tier: 2, answers: { Budget: 'Under $2,000', Timeline: '1–2 weeks' } },
  };
  assert.equal(resolve(p).find((f) => f.label === 'Budget')?.resolved, false);
  const risks = riskList(p).map((r) => r.title);
  for (const title of [
    'Budget mismatch',
    'Budget below scope estimate',
    'Scope mismatch',
    'Launch window too short',
  ])
    assert.ok(risks.includes(title));
  assert.equal(
    resolve({ ...p, answers: p.client.answers }).find((f) => f.label === 'Budget')?.resolved,
    true,
  );
});
