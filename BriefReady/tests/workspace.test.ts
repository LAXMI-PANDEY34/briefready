import assert from 'node:assert/strict';
import test from 'node:test';
import { localAnalysis } from '../lib/analyze';
import { clientBrief } from '../lib/brief';
import { detachReview, type Project } from '../lib/model';
import { report } from '../lib/report';
import { hasManualWork, migrateProject, newVersion } from '../lib/workspace';

const draft = 'Build a modern website quickly';
const project: Project = {
  id: 'current',
  tier: 1,
  draft,
  name: 'Website',
  analysis: localAnalysis(draft),
  answers: {},
};

test('legacy guesses migrate once and never become client requirements', () => {
  const saved = { ...project, answers: { Budget: 'private guess' } };
  const migrated = migrateProject(saved);
  assert.equal(migrated.expectations?.Budget, 'private guess');
  assert.equal(migrated.notes?.Budget, 'private guess');
  assert.equal(report(migrated).score, report(project).score);
  assert.doesNotMatch(clientBrief(migrated), /private guess/);
  assert.equal(migrateProject(saved, 2).answers.Budget, 'private guess');
});

test('reanalysis keeps decisions and keys with their original message only', () => {
  const edited = {
    ...project,
    draft: 'A landing page',
    answers: { Budget: '$500' },
    share: 'shared',
    reviewAccess: { id: 'shared', ownerToken: 'owner', replyToken: 'reply', expiresAt: 'later' },
    sharedQuestions: [],
    extras: [{ id: 'task', text: 'Approved draft', done: true }],
  };
  assert.equal(hasManualWork(project), false);
  assert.equal(hasManualWork(edited), true);
  const [fresh, previous] = newVersion(edited, localAnalysis(edited.draft), 'new', false);
  assert.equal(fresh.draft, edited.draft);
  assert.equal(hasManualWork(fresh), false);
  assert.equal(previous.draft, draft);
  assert.equal(previous.extras?.[0].done, true);
  assert.equal(previous.answers.Budget, '$500');
  assert.equal(previous.reviewAccess?.ownerToken, 'owner');
  const detached = { ...previous, ...detachReview(previous) };
  assert.equal(detached.share, undefined);
  assert.equal(detached.sharedQuestions, undefined);
  assert.deepEqual(detached.priorReviews, [
    { id: 'shared', ownerToken: 'owner', expiresAt: 'later' },
  ]);
});
