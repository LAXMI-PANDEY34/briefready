import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, unlink, utimes, writeFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { app } from '../backend/app';
import { suggestedScope } from '../lib/model';

// Never run tests against the application's production database.
delete process.env.DATABASE_URL;
delete process.env.RENDER;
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

async function lifecycle(t: TestContext, databaseUrl?: string) {
  process.env.DATABASE_URL = databaseUrl || '';
  const db = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;
  const legacyId = randomUUID();
  const ids = [legacyId];
  t.after(async () => {
    delete process.env.DATABASE_URL;
    if (db) {
      await db.query('DELETE FROM briefready_reviews WHERE id = ANY($1::uuid[])', [ids]);
      await db.end();
    } else {
      for (const id of ids) await rm(`.data/${id}.json`, { force: true });
    }
  });
  // Seed the previous storage format before the API initializes its schema.
  const start = Date.now();
  let now = start;
  t.mock.method(Date, 'now', () => now);
  if (db) {
    await db.query(`CREATE TABLE IF NOT EXISTS briefready_reviews (
      id uuid PRIMARY KEY, snapshot jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await db.query(
      'INSERT INTO briefready_reviews (id, snapshot, created_at) VALUES ($1, $2, $3)',
      [legacyId, snapshot, new Date(start)],
    );
  } else {
    await mkdir('.data', { recursive: true });
    const file = `.data/${legacyId}.json`;
    await writeFile(file, JSON.stringify(snapshot), { flag: 'wx' });
    await utimes(file, new Date(start), new Date(start));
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
  ids.push(id);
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
  ids.push(other.id);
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

  now = start + month - 1000;
  assert.equal((await submit(legacy, 'PUT', reply)).status, 200);
  assert.deepEqual(await (await app.request(legacy)).json(), { ...snapshot, reply });
  assert.equal((await submit(second, 'PUT', reply, other.replyToken)).status, 200);
  now = start + month;
  assert.equal((await app.request(legacy)).status, 404);
  assert.equal((await get(second, other.ownerToken)).status, 404);
  assert.equal((await submit(second, 'PUT', reply, other.replyToken)).status, 404);
  assert.equal((await submit(second, 'DELETE', undefined, other.ownerToken)).status, 404);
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
