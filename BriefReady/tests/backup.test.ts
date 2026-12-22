import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { localAnalysis } from '../lib/analyze';
import {
  BackupError,
  maxBackupBytes,
  parseBackup,
  serializeBackup,
  type BackupData,
} from '../lib/backup';
import { previewDrive } from '../lib/drive-backup';
import { examples, projectScope, type Project } from '../lib/model';
import { currentDraft, saveDraft } from '../lib/report';

const date = '2026-09-15T12:00:00.000Z';
function access() {
  return { id: crypto.randomUUID(), ownerToken: 'a'.repeat(43), expiresAt: date };
}
function workspace(): BackupData {
  const draft = examples[0].text;
  const analysis = localAnalysis(draft);
  analysis.findings[0].reason = 'Evidence in the source';
  const link = access();
  const approval = { name: 'Client', approvedAt: date };
  const p: Project = {
    id: crypto.randomUUID(),
    previousId: 'first',
    name: 'Bakery',
    draft,
    analysis,
    tier: 1,
    answers: {},
    notes: { Budget: 'Private note' },
    expectations: { Budget: '$500' },
    tasks: { Gallery: { original: 'gallery', done: true } },
    extras: [{ id: crypto.randomUUID(), done: false, text: 'Manual task' }],
    reviewAccess: { ...link, replyToken: 'b'.repeat(43) },
    share: link.id,
    sharedQuestions: [{ label: 'Budget', question: 'How much?', choices: [] }],
    client: { tier: 2, answers: { Budget: '$400' } },
    priorReviews: [access()],
    signoff: { ...access(), replyToken: 'c'.repeat(43), text: '  Approved\n', approval },
    receipts: [{ id: crypto.randomUUID(), text: 'Original', approval }],
  };
  p.scope = projectScope(p);
  const form = currentDraft(p);
  p.form = saveDraft(p, form);
  p.googleForm = {
    editUrl: 'https://docs.google.com/forms/d/abc_123/edit',
    responseUrl: 'https://docs.google.com/forms/d/e/abc-123/viewform',
    snapshot: JSON.stringify(form),
  };
  return {
    projects: [p, { id: 'first', name: 'Draft', draft: '', analysis: null, tier: 0, answers: {} }],
    profile: 'Owner',
    templates: [{ id: crypto.randomUUID(), title: 'Sample', text: draft }],
  };
}

test('JSON round trip preserves versions, form equality, notes, approvals and revocation keys offline', (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('offline transfer used the network'));
  const data = workspace();
  const json = serializeBackup(data);
  const restored = parseBackup(json);
  assert.deepEqual(restored.data, JSON.parse(JSON.stringify(data)));
  const p = restored.data.projects[0];
  assert.equal(JSON.stringify(currentDraft(p)), p.googleForm!.snapshot);
  assert.equal(restored.version, 1);
  assert.ok(Number.isFinite(Date.parse(restored.savedAt)));
});

test('reject malformed, unsupported, oversized or ambiguous workspaces', () => {
  const backup = parseBackup(serializeBackup(workspace()));
  const data = backup.data;
  for (const invalid of [
    'not JSON',
    '[]',
    'null',
    ' '.repeat(maxBackupBytes + 1),
    JSON.stringify({ ...backup, version: 2 }),
    JSON.stringify({ ...backup, savedAt: 'yesterday' }),
    JSON.stringify({ ...backup, access_token: 'secret' }),
    JSON.stringify({ ...backup, data: { ...data, projects: [] } }),
    JSON.stringify({
      ...backup,
      data: { ...data, projects: [...data.projects, data.projects[1]] },
    }),
    JSON.stringify({ ...backup, data: { ...data, profile: {} } }),
    JSON.stringify({
      ...backup,
      data: { ...data, templates: [{ id: 'not-valid', title: [], text: '' }] },
    }),
  ])
    assert.throws(() => parseBackup(invalid), BackupError);
  assert.throws(() => serializeBackup({ ...data, projects: [] }), BackupError);
});

test('reject unsafe paths, prototype lookups, malformed nested state and invalid approvals', () => {
  const backup = parseBackup(serializeBackup(workspace()));
  const p = backup.data.projects[0];
  const pkg = p.scope!.packages[0];
  const changes = [
    { id: '../bad' },
    { previousId: p.id },
    { tier: 3 },
    { client: { tier: -1, answers: {} } },
    { share: crypto.randomUUID() },
    { share: '123&key=bad' },
    { reviewAccess: { ...p.reviewAccess, replyToken: 'short' } },
    { priorReviews: [{ ...access(), ownerToken: 'x\ny' }] },
    { answers: JSON.parse('{"__proto__":"not allowed"}') },
    { notes: { Budget: { amount: 1 } } },
    { expectations: { toString: 'x' } },
    { additions: [{ ...p.analysis!.findings[0], label: 'constructor' }] },
    { additions: [p.analysis!.findings[0]] },
    { analysis: { ...p.analysis, kind: 'constructor' } },
    { analysis: { ...p.analysis, findings: [{ ...p.analysis!.findings[0], reason: {} }] } },
    { scope: { ...p.scope, items: [] } },
    { scope: { ...p.scope, packages: [pkg] } },
    { scope: { ...p.scope, currency: '???' } },
    { scope: { ...p.scope, packages: [{ ...pkg, demo: 4 }, ...p.scope!.packages.slice(1)] } },
    { tasks: { Gallery: { original: [], done: 'yes' } } },
    { extras: [{}] },
    { form: { ...p.form, reviewedIds: null } },
    { sharedQuestions: [{ choices: {} }] },
    { googleForm: { ...p.googleForm, editUrl: 'javascript:alert(1)' } },
    {
      googleForm: {
        ...p.googleForm,
        responseUrl: 'https://docs.google.com@evil.org/forms/d/a/viewform',
      },
    },
    {
      googleForm: {
        ...p.googleForm,
        responseUrl: 'https://docs.google.com/forms/d/a/viewform?redirect=bad',
      },
    },
    { signoff: { ...p.signoff, text: 'x'.repeat(45001) } },
    { signoff: { ...p.signoff, approval: { approvedAt: date, name: 'x'.repeat(121) } } },
    { receipts: [{ ...p.receipts![0], approval: { name: 'Person', approvedAt: 'now' } }] },
  ];
  for (const change of changes) {
    const data = { ...backup.data, projects: [{ ...p, ...change }] };
    assert.throws(
      () => parseBackup(JSON.stringify({ ...backup, data })),
      BackupError,
      Object.keys(change)[0],
    );
  }
});

const token = 'fake-google-oauth';
const signal = new AbortController().signal;
const file = {
  id: 'abc_123-xyz',
  version: '12',
  size: '1200',
  mimeType: 'application/json',
  appProperties: { briefready: 'workspace' },
  ownedByMe: true,
  shared: false,
  trashed: false,
};
const listingFor = (json: string) => ({
  files: [{ ...file, size: String(Buffer.byteLength(json)) }],
});
const driveJson = serializeBackup(workspace());
const found = listingFor(driveJson);
const empty = { files: [] };
function mockDrive(t: TestContext, ...responses: unknown[]) {
  const calls: Request[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const req = new Request(url, init);
    assert.equal(new URL(url).origin, 'https://www.googleapis.com');
    assert.ok(!url.includes(token));
    assert.equal(req.headers.get('Authorization'), `Bearer ${token}`);
    assert.equal(req.redirect, 'error');
    assert.equal(req.cache, 'no-store');
    calls.push(req);
    assert.ok(responses.length, 'unexpected Drive request');
    const next = responses.shift();
    return next instanceof Response ? next : Response.json(next);
  });
  return calls;
}

test('Drive preview is read-only; explicit first push creates one marked JSON file, never permissions', async (t) => {
  const calls = mockDrive(t, empty, empty, file);
  const preview = await previewDrive(token, signal);
  assert.equal(preview.backup, null);
  assert.equal(calls.length, 1);
  assert.match(new URL(calls[0].url).searchParams.get('q')!, /appProperties has .*briefready/);
  await preview.push(workspace(), signal);
  assert.deepEqual(
    calls.map((r) => r.method),
    ['GET', 'GET', 'POST'],
  );
  const create = calls[2];
  assert.match(create.url, /upload\/drive\/v3\/files\?uploadType=multipart&/);
  assert.equal(new URL(create.url).searchParams.get('ignoreDefaultVisibility'), 'true');
  assert.match(create.headers.get('Content-Type')!, /^multipart\/related; boundary=/);
  const body = await create.text();
  assert.ok(body.includes('"appProperties":{"briefready":"workspace"}'));
  assert.ok(body.includes('Private note'));
  assert.ok(!body.includes(token));
  assert.ok(!body.includes('permissions'));
});

test('Drive pull validates media; push rechecks and patches only the previewed private file', async (t) => {
  const json = driveJson;
  const calls = mockDrive(t, found, new Response(json), found, found, file);
  const preview = await previewDrive(token, signal);
  assert.deepEqual(preview.backup, JSON.parse(json));
  await preview.checkVersion(signal);
  assert.ok(calls.every((r) => r.method === 'GET'));
  assert.ok(calls[1].url.endsWith(`/${file.id}?alt=media`));
  const data = { ...preview.backup!.data, profile: 'Other device' };
  await preview.push(data, signal);
  assert.deepEqual(
    calls.map((r) => r.method),
    ['GET', 'GET', 'GET', 'GET', 'PATCH'],
  );
  assert.ok(calls[4].url.endsWith(`/${file.id}?uploadType=media`));
  assert.deepEqual(parseBackup(await calls[4].text()).data, data);
});

test('no writes on new, changed, deleted, shared or ambiguous Drive backups', async (t) => {
  const media = () => new Response(driveJson);
  const changed = { files: [{ ...file, version: '13' }] };
  const shared = { files: [{ ...file, shared: true }] };
  const calls = mockDrive(t, empty, found, found, media(), changed, empty, shared, {
    files: [file, file],
  });
  const initial = await previewDrive(token, signal);
  await assert.rejects(initial.push(workspace(), signal), /changed/);
  const preview = await previewDrive(token, signal);
  await assert.rejects(preview.checkVersion(signal), /changed/);
  await assert.rejects(preview.push(workspace(), signal), /changed/);
  await assert.rejects(preview.push(workspace(), signal), /private/);
  await assert.rejects(preview.push(workspace(), signal), /multiple/);
  assert.ok(calls.every((r) => r.method === 'GET'));
});

test('fail closed on unsafe Drive metadata, invalid or oversized media and denied access', async (t) => {
  const results = [
    { files: [{ ...file, id: '../wrong' }] },
    { files: [{ ...file, ownedByMe: false }] },
    { files: [{ ...file, appProperties: {} }] },
    { files: [{ ...file, shared: undefined }] },
    { files: [{ ...file, size: String(maxBackupBytes + 1) }] },
    { files: [], nextPageToken: 'more' },
    { files: [], incompleteSearch: true },
    new Response('sensitive failure', { status: 403 }),
  ];
  const calls = mockDrive(
    t,
    ...results,
    listingFor('{}'),
    new Response('{}'),
    found,
    new Response('x'.repeat(maxBackupBytes + 1)),
  );
  for (let i = 0; i < results.length; i++)
    await assert.rejects(previewDrive(token, signal), BackupError);
  assert.equal(calls.length, results.length);
  await assert.rejects(previewDrive(token, signal), /Invalid/);
  await assert.rejects(previewDrive(token, signal), /limited/);
  assert.ok(calls.every((r) => r.method === 'GET'));
});
