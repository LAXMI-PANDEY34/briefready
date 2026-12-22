import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { POST as analyze } from './analyze/route';
import * as review from './review/route';
import { rateLimit } from './rate-limit';

export const app = new Hono();

// Vercel forwards same-origin requests. No cross-origin browser access is needed.
app.use('/api/*', async (c, next) => {
  const json = /^application\/json(?:;|$)/i.test(c.req.header('content-type') || '');
  if (['POST', 'PUT'].includes(c.req.method) && !json) {
    return c.json({ error: 'Expected JSON' }, 415);
  }
  await next();
  c.header('Cache-Control', 'no-store');
});
// Only the routes that consume JSON need body buffering. In particular an empty
// DELETE can arrive from a proxy without Content-Length or a readable stream.
app.on(
  ['POST', 'PUT'],
  '/api/*',
  bodyLimit({
    maxSize: 256 * 1024,
    onError: (c) => c.json({ error: 'Request too large' }, 413),
  }),
);

app.get('/api/health', (c) => c.json({ ok: true, aiEnabled: !!process.env.OPENAI_API_KEY }));
app.post('/api/analyze', rateLimit(20), (c) => analyze(c.req.raw));
app.get('/api/review', rateLimit(180), (c) => review.GET(c.req.raw));
app.post('/api/review', rateLimit(30), (c) => review.POST(c.req.raw));
app.put('/api/review', rateLimit(30), (c) => review.PUT(c.req.raw));
app.delete('/api/review', rateLimit(30), (c) => review.DELETE(c.req.raw));
