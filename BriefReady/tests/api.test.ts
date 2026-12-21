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
