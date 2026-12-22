import test, { after, before, beforeEach, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, unlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Pool } from 'pg';
import { app } from '../backend/app';
import { suggestedScope } from '../lib/model';

// Never run tests against the application's production database.
delete process.env.DATABASE_URL;
delete process.env.RENDER;
// A simulated 30-day clock jump must never purge the developer's own .data files.
const cwd = process.cwd();
let work: string;
before(async () => {
  work = await mkdtemp(join(tmpdir(), 'briefready-reviews-'));
  process.chdir(work);
  assert.notEqual(process.cwd(), cwd);
});
beforeEach(() => {
  assert.equal(process.cwd(), work);
});
after(async () => {
  process.chdir(cwd);
  await rm(work, { recursive: true, force: true });
});

const endpoint = '/api/review';
const get = (url: string, token: string) =>
  app.request(url, { headers: { Authorization: `Bearer ${token}` } });
const submit = (url: string, method: 'POST' | 'PUT' | 'DELETE', data?: unknown, token?: string) =>
  app.request(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(data),
  });
const snapshot = {
  name: 'Sample',
  kind: 'bakery',
  brand: 'Sample bakery',
  questions: [{ label: 'Budget', question: 'What is your budget?', choices: [] }],
};

test('Render without a database reports unavailable storage, not a missing review', async (t) => {
  process.env.RENDER = 'true';
  t.after(() => {
    delete process.env.RENDER;
  });
  t.mock.method(console, 'error', () => {});
  assert.equal((await submit(endpoint, 'POST', snapshot)).status, 503);
  assert.equal((await app.request(`${endpoint}?id=${randomUUID()}`)).status, 503);
  assert.equal((await app.request(`${endpoint}?id=invalid`)).status, 404);
});

const month = 30 * 24 * 60 * 60 * 1000;
const reply = { tier: 1, answers: { Budget: '$3,000' } };
const signoff = { ...snapshot, questions: [], signoff: '  Final brief\n\nBudget: $3,000\n' };
const approval = { approval: { name: 'Client', approved: true } };

test('sign-off requires only a final text snapshot and an explicit, named approval', async (t) => {
  for (const patch of [
    { signoff: '' },
    { signoff: ' \n ' },
    { signoff: 'x'.repeat(45_001) },
    { signoff: 'a\0b' },
    { signoff: {} },
    { questions: snapshot.questions },
    { questions: undefined },
    { scope: suggestedScope('bakery', snapshot.brand) },
  ]) {
    assert.equal((await submit(endpoint, 'POST', { ...signoff, ...patch })).status, 400);
  }
  const valid = { ...signoff, signoff: 'x'.repeat(45_000) };
  const res = await submit(endpoint, 'POST', { ...valid, ...approval, reply, text: 'private' });
  assert.equal(res.status, 200);
  const { id, replyToken } = await res.json();
  t.after(() => unlink(`.data/${id}.json`));
  const url = `${endpoint}?id=${id}`;
  for (const body of [
    { approval: null },
    { approval: { name: 'Client' } },
    { approval: { name: 'Client', approved: false } },
    { approval: { name: 'Client', approved: 'true' } },
    ...['  ', ' a ', 'A\0B', 'A\nB', 'x'.repeat(121), 123].map((name) => ({
      approval: { name, approved: true },
    })),
    { ...approval, ...reply },
    { tier: 1, answers: {} },
  ]) {
    assert.equal((await submit(url, 'PUT', body, replyToken)).status, 400);
  }
  assert.deepEqual(await (await get(url, replyToken)).json(), valid);
  const name = 'x'.repeat(120);
  const request = { approval: { name, approved: true } };
  assert.equal((await submit(url, 'PUT', request, replyToken)).status, 200);
  assert.equal((await (await get(url, replyToken)).json()).approval.name, name);
});

async function lifecycle(t: TestContext, databaseUrl?: string) {
  // Isolate the table too: automatic expiry deletes all old rows, not just fixture IDs.
  const schema = `test_${randomUUID().replaceAll('-', '')}`;
  const connection = databaseUrl ? new URL(databaseUrl) : null;
  connection?.searchParams.set('options', `-c search_path=${schema}`);
  process.env.DATABASE_URL = connection?.href || '';
  const db = connection ? new Pool({ connectionString: connection.href }) : null;
  const legacyId = randomUUID();
  const untouchedId = randomUUID();
  t.after(async () => {
    delete process.env.DATABASE_URL;
    if (db) {
      try {
        await db.query(`DROP SCHEMA ${schema} CASCADE`);
      } finally {
        await db.end();
      }
    }
  });
  // Seed the previous storage format before the API initializes its schema.
  // Keep the mocked clock moving forward between suites (including rate limit windows).
  // Whole seconds avoid filesystem mtime rounding at the legacy expiry boundary.
  const start = Math.ceil(Date.now() / 1000) * 1000 + (db ? 2 * month : 60_000);
  let now = start;
  t.mock.method(Date, 'now', () => now);
  const unrelated = new Map([
    ['notes.json', JSON.stringify(snapshot)],
    [`${randomUUID()}.json`, '{'],
    [`${randomUUID()}.json`, JSON.stringify({ ...snapshot, other: 'unrelated' })],
    [
      `${randomUUID()}.json`,
      JSON.stringify({ ...snapshot, questions: [{ ...snapshot.questions[0], other: true }] }),
    ],
    [`${randomUUID()}.json`, JSON.stringify({ snapshot: {}, created_at: new Date(0) })],
    [`${randomUUID()}.json`, JSON.stringify(signoff)],
    [
      `${randomUUID()}.json`,
      JSON.stringify({
        snapshot: signoff,
        created_at: new Date(0),
        owner_hash: null,
        reply_hash: null,
      }),
    ],
  ]);
  if (db) {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`CREATE TABLE briefready_reviews (
      id uuid PRIMARY KEY, snapshot jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await db.query(
      'INSERT INTO briefready_reviews (id, snapshot, created_at) VALUES ($1, $2, $3), ($4, $2, $3)',
      [legacyId, snapshot, new Date(start), untouchedId],
    );
  } else {
    await mkdir('.data', { recursive: true });
    for (const legacy of [legacyId, untouchedId]) {
      const file = `.data/${legacy}.json`;
      await writeFile(file, JSON.stringify(snapshot), { flag: 'wx' });
      await utimes(file, new Date(start), new Date(start));
    }
    for (const [name, contents] of unrelated) {
      await writeFile(`.data/${name}`, contents, { flag: 'wx' });
      await utimes(`.data/${name}`, new Date(0), new Date(0));
    }
    await mkdir(`.data/${randomUUID()}.json`);
  }
  const legacy = `${endpoint}?id=${legacyId}`;
  assert.deepEqual(await (await app.request(legacy)).json(), snapshot);
  assert.equal((await submit(legacy, 'DELETE')).status, 403);

  const response = await submit(endpoint, 'POST', {
    ...snapshot,
    text: 'private notes',
    answers: reply.answers,
    ownerToken: 'ignored',
    replyToken: 'ignored',
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { id, ownerToken, replyToken, expiresAt } = await response.json();
  assert.equal((await submit(legacy, 'PUT', approval)).status, 403);
  assert.equal((await submit(`${endpoint}?id=${id}`, 'PUT', approval, replyToken)).status, 400);
  assert.match(ownerToken, /^[\w-]{43}$/);
  assert.match(replyToken, /^[\w-]{43}$/);
  assert.notEqual(ownerToken, replyToken);
  assert.equal(expiresAt, new Date(start + month).toISOString());
  const url = `${endpoint}?id=${id}`;
  const read = async (token: string) => {
    const res = await get(url, token);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    return res.json();
  };
  assert.equal((await app.request(`${endpoint}?id=${randomUUID()}`)).status, 404);
  assert.equal((await app.request(url)).status, 403);
  assert.equal((await app.request(`${url}&token=${replyToken}`)).status, 403);
  assert.equal((await get(url, 'x'.repeat(43))).status, 403);
  for (const token of [undefined, ownerToken, 'x'.repeat(43)]) {
    assert.equal((await submit(url, 'PUT', reply, token)).status, 403);
  }
  assert.equal(
    (await submit(`${url}&token=${replyToken}`, 'PUT', { ...reply, replyToken })).status,
    403,
  );
  assert.equal((await submit(url, 'DELETE')).status, 403);
  assert.equal((await submit(url, 'DELETE', undefined, replyToken)).status, 403);
  assert.equal((await submit(url, 'PUT', { tier: 1, answers: {} }, replyToken)).status, 400);
  assert.deepEqual(await read(replyToken), snapshot);
  for (const tier of [2, 1]) {
    const update = { ...reply, tier };
    assert.equal((await submit(url, 'PUT', update, replyToken)).status, 200);
    for (const token of [ownerToken, replyToken]) {
      assert.deepEqual(await read(token), { ...snapshot, reply: update });
    }
  }
  const stored = db
    ? (await db.query('SELECT * FROM briefready_reviews WHERE id = $1', [id])).rows[0]
    : JSON.parse(await readFile(`.data/${id}.json`, 'utf8'));
  assert.deepEqual(stored.snapshot, { ...snapshot, reply });
  for (const token of [ownerToken, replyToken]) assert.ok(!JSON.stringify(stored).includes(token));

  const other = await (await submit(endpoint, 'POST', snapshot)).json();
  const second = `${endpoint}?id=${other.id}`;
  assert.equal((await get(second, ownerToken)).status, 403);
  assert.equal((await get(second, replyToken)).status, 403);
  assert.equal((await submit(second, 'PUT', reply, replyToken)).status, 403);
  assert.equal((await submit(second, 'DELETE', undefined, ownerToken)).status, 403);
  const [, revoked] = await Promise.all([
    submit(url, 'PUT', reply, replyToken),
    submit(url, 'DELETE', undefined, ownerToken),
  ]);
  assert.equal(revoked.status, 200);
  assert.deepEqual(await revoked.json(), { ok: true });
  assert.equal((await get(url, replyToken)).status, 404);
  assert.equal((await submit(url, 'PUT', reply, replyToken)).status, 404);
  assert.equal((await submit(url, 'DELETE', undefined, ownerToken)).status, 404);

  const final = await (await submit(endpoint, 'POST', signoff)).json();
  const link = `${endpoint}?id=${final.id}`;
  assert.equal((await app.request(link)).status, 403);
  assert.deepEqual(await (await get(link, final.replyToken)).json(), signoff);
  for (const token of [undefined, final.ownerToken, other.replyToken]) {
    assert.equal((await submit(link, 'PUT', approval, token)).status, 403);
  }
  assert.equal((await submit(`${link}&token=${final.replyToken}`, 'PUT', approval)).status, 403);
  const names = ['Li', 'Sam'];
  const attempts = await Promise.all(
    names.map((name) => {
      const request = { approval: { name: ` ${name} `, approved: true, approvedAt: 'forged' } };
      return submit(link, 'PUT', request, final.replyToken);
    }),
  );
  assert.deepEqual(attempts.map((res) => res.status).sort(), [200, 409]);
  const winner = attempts.findIndex((res) => res.status === 200);
  assert.deepEqual(await attempts[winner].json(), { ok: true });
  const approved = {
    ...signoff,
    approval: { name: names[winner], approvedAt: new Date(now).toISOString() },
  };
  now += 1000;
  assert.equal((await submit(link, 'PUT', approval, final.replyToken)).status, 409);
  assert.equal((await submit(link, 'PUT', approval, final.ownerToken)).status, 403);
  assert.equal((await submit(link, 'DELETE', undefined, final.replyToken)).status, 403);
  for (const token of [final.ownerToken, final.replyToken]) {
    const confirmed = await get(link, token);
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await confirmed.json(), approved);
  }
  const revocable = await (await submit(endpoint, 'POST', signoff)).json();
  const revokeUrl = `${endpoint}?id=${revocable.id}`;
  const [, removed] = await Promise.all([
    submit(revokeUrl, 'PUT', approval, revocable.replyToken),
    submit(revokeUrl, 'DELETE', undefined, revocable.ownerToken),
  ]);
  assert.equal(removed.status, 200);
  assert.equal((await get(revokeUrl, revocable.replyToken)).status, 404);

  now = start + month - 1000;
  assert.equal((await submit(legacy, 'PUT', reply)).status, 200);
  assert.deepEqual(await (await app.request(legacy)).json(), { ...snapshot, reply });
  assert.equal((await submit(second, 'PUT', reply, other.replyToken)).status, 200);
  now = start + month;
  assert.equal((await app.request(legacy)).status, 404);
  assert.equal((await get(second, other.ownerToken)).status, 404);
  assert.equal((await submit(second, 'PUT', reply, other.replyToken)).status, 404);
  assert.equal((await submit(second, 'DELETE', undefined, other.ownerToken)).status, 404);
  assert.equal((await get(link, final.ownerToken)).status, 404);
  assert.equal((await submit(link, 'PUT', approval, final.replyToken)).status, 404);

  // No purge was due at the expiration boundary. The next hourly pass must remove
  // ordinary, approved, migrated and untouched legacy reviews, but not active ones.
  const active = await (await submit(endpoint, 'POST', signoff)).json();
  const expired = [legacyId, untouchedId, other.id, final.id];
  const expiredCount = async () => {
    if (db) {
      const result = await db.query(
        'SELECT id FROM briefready_reviews WHERE id = ANY($1::uuid[])',
        [expired],
      );
      return result.rowCount;
    }
    const files = await readdir('.data');
    return expired.filter((id) => files.includes(`${id}.json`)).length;
  };
  assert.equal(await expiredCount(), expired.length);
  now += 60 * 60 * 1000;
  const stillActive = await get(`${endpoint}?id=${active.id}`, active.ownerToken);
  assert.deepEqual(await stillActive.json(), signoff);
  assert.equal(await expiredCount(), 0);
  if (!db) {
    for (const [name, contents] of unrelated) {
      assert.equal(await readFile(`.data/${name}`, 'utf8'), contents);
    }
  }
}

test('custom scopes are validated and private data is not persisted in the review', async () => {
  const scope = suggestedScope('bakery', snapshot.brand, 'INR');
  Object.assign(scope.packages[1], { name: 'Growth', price: 48000, days: 22, demo: 0 });
  for (const invalid of [
    { currency: 'BAD' },
    { items: [] },
    { packages: scope.packages.slice(1) },
    ...[{ price: -1 }, { days: 0 }, { name: 'growth' }, { features: [] }, { demo: 3 }].map(
      (patch) => ({
        packages: [{ ...scope.packages[0], ...patch }, ...scope.packages.slice(1)],
      }),
    ),
  ]) {
    assert.equal(
      (await submit(endpoint, 'POST', { ...snapshot, scope: { ...scope, ...invalid } })).status,
      400,
    );
  }
  const res = await submit(endpoint, 'POST', {
    ...snapshot,
    scope: { ...scope, draft: 'secret' },
    tier: 2,
    answers: { Budget: 'private' },
  });
  assert.equal(res.status, 200);
  const { id, ownerToken } = await res.json();
  try {
    assert.deepEqual(await (await get(`${endpoint}?id=${id}`, ownerToken)).json(), {
      ...snapshot,
      scope,
    });
  } finally {
    await unlink(`.data/${id}.json`);
  }
});

test('review questions accept 300 characters and 12 choices of 120 characters each', async (t) => {
  const question = 'Q'.repeat(300);
  const choices = Array.from({ length: 12 }, (_, i) => String(i).padStart(120, 'x'));
  const review = { ...snapshot, questions: [{ label: 'Budget', question, choices }] };
  const res = await submit(endpoint, 'POST', review);
  assert.equal(res.status, 200);
  const { id, replyToken } = await res.json();
  t.after(() => unlink(`.data/${id}.json`));
  assert.deepEqual(await (await get(`${endpoint}?id=${id}`, replyToken)).json(), review);
  for (const invalid of [
    { question: question + '?' },
    { choices: [...choices, 'extra'] },
    { choices: ['x'.repeat(121)] },
  ]) {
    const questions = [{ ...review.questions[0], ...invalid }];
    assert.equal((await submit(endpoint, 'POST', { ...snapshot, questions })).status, 400);
  }
});

test('reviews honor optional questions but reject unrequested answers', async (t) => {
  const questions = [{ ...snapshot.questions[0], required: false }];
  const res = await submit(endpoint, 'POST', { ...snapshot, questions });
  assert.equal(res.status, 200);
  const { id, replyToken } = await res.json();
  t.after(() => unlink(`.data/${id}.json`));
  const url = `${endpoint}?id=${id}`;
  assert.equal((await submit(url, 'PUT', { tier: 0, answers: {} }, replyToken)).status, 200);
  assert.equal(
    (await submit(url, 'PUT', { tier: 0, answers: { other: 'value' } }, replyToken)).status,
    400,
  );
});

test('local review permissions, revocation, expiry and legacy files', (t) => lifecycle(t));
test(
  'Postgres migration, permissions, revocation and expiry',
  { skip: !process.env.TEST_DATABASE_URL },
  (t) => lifecycle(t, process.env.TEST_DATABASE_URL),
);
