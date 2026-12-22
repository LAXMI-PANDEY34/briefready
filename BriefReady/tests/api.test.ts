import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../backend/app';

delete process.env.OPENAI_API_KEY;
const post = (body: string, type = 'application/json') =>
  app.request('/api/analyze', { method: 'POST', headers: { 'Content-Type': type }, body });

test('health exposes the analysis mode, never the provider key', async (t) => {
  assert.deepEqual(await (await app.request('/api/health')).json(), { ok: true, aiEnabled: false });
  process.env.OPENAI_API_KEY = 'test-only';
  t.after(() => {
    delete process.env.OPENAI_API_KEY;
  });
  const result = await app.request('/api/health');
  assert.deepEqual(await result.json(), { ok: true, aiEnabled: true });
  assert.equal(result.headers.get('cache-control'), 'no-store');
});

test('the standalone API handles analysis but not frontend pages', async () => {
  const result = await post(JSON.stringify({ text: 'Build a website for my bakery.' }));
  assert.equal(result.status, 200);
  assert.equal((await result.json()).kind, 'bakery');
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.equal((await app.request('/')).status, 404);
  assert.equal((await app.request('/api/review?id=invalid')).status, 404);
  assert.equal((await post('not json')).status, 400);
  assert.equal((await post('{}', 'text/plain')).status, 415);
  assert.equal((await post('x'.repeat(256 * 1024 + 1))).status, 413);
});

test('per-client request limits reset and keep review reads and writes independent', async (t) => {
  const previous = process.env.RENDER;
  process.env.RENDER = 'true';
  t.after(() => {
    if (previous === undefined) delete process.env.RENDER;
    else process.env.RENDER = previous;
  });
  let now = Date.now() + 60_000;
  t.mock.method(Date, 'now', () => now);
  const request = (path: string, address = '192.0.2.1') =>
    app.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': address },
      body: '{}',
    });
  for (const [path, limit] of [
    ['/api/analyze', 20],
    ['/api/review', 30],
  ] as const) {
    for (let i = 0; i < limit; i++) assert.equal((await request(path)).status, 400);
    const limited = await request(path, '192.0.2.3, 192.0.2.1');
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('retry-after'), '60');
    assert.equal((await request(path, '192.0.2.2')).status, 400);
  }
  const read = await app.request('/api/review?id=invalid', {
    headers: { 'X-Forwarded-For': '192.0.2.1' },
  });
  assert.equal(read.status, 404);
  assert.equal((await app.request('/api/health')).status, 200);
  now += 60_000;
  assert.equal((await request('/api/review')).status, 400);
});
