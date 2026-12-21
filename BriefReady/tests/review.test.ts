import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import { Pool } from 'pg';
import { app } from '../backend/app';
import { suggestedScope } from '../lib/model';

// Never run tests against the application's production database.
delete process.env.DATABASE_URL;
delete process.env.RENDER;
const endpoint = '/api/review';
const submit = (url: string, method: 'POST' | 'PUT', data: unknown) =>
  app.request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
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

async function lifecycle(databaseUrl?: string) {
  process.env.DATABASE_URL = databaseUrl || '';
  const response = await submit(endpoint, 'POST', {
    ...snapshot,
    text: 'private notes',
    answers: { Budget: '$3,000' },
  });
  assert.equal(response.status, 200);
  const { id } = await response.json();
  const url = endpoint + '?id=' + id;
  const read = async () => {
    const res = await app.request(url);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    return res.json();
  };
  const db = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;
  try {
    assert.deepEqual(await read(), snapshot);
    assert.equal((await app.request(`${endpoint}?id=${randomUUID()}`)).status, 404);
    assert.equal((await submit(url, 'PUT', { tier: 1, answers: {} })).status, 400);
    for (const tier of [2, 1]) {
      const reply = { tier, answers: { Budget: `$${tier},000` } };
      assert.equal((await submit(url, 'PUT', reply)).status, 200);
      assert.deepEqual(await read(), { ...snapshot, reply });
      if (db) {
        const result = await db.query('SELECT snapshot FROM briefready_reviews WHERE id = $1', [id]);
        assert.deepEqual(result.rows[0].snapshot, { ...snapshot, reply });
      }
    }
  } finally {
    delete process.env.DATABASE_URL;
    if (db) {
      await db.query('DELETE FROM briefready_reviews WHERE id = $1', [id]);
      await db.end();
    } else {
      await unlink(`.data/${id}.json`);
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
    ...[{ price: -1 }, { days: 0 }, { name: 'growth' }, { features: [] }, { demo: 3 }].map((patch) => ({
      packages: [{ ...scope.packages[0], ...patch }, ...scope.packages.slice(1)],
    })),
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
  const { id } = await res.json();
  try {
    assert.deepEqual(await (await app.request(`${endpoint}?id=${id}`)).json(), { ...snapshot, scope });
  } finally {
    await unlink(`.data/${id}.json`);
  }
});

test('local review exposes only the snapshot and latest complete reply', () => lifecycle());
test('Postgres review persists across connections', { skip: !process.env.TEST_DATABASE_URL }, () =>
  lifecycle(process.env.TEST_DATABASE_URL),
);
