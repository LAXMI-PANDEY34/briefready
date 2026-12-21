import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { POST as analyze } from './analyze/route';
import * as review from './review/route';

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
app.use('/api/*', bodyLimit({
  maxSize: 256 * 1024,
  onError: (c) => c.json({ error: 'Request too large' }, 413),
}));

app.get('/api/health', (c) => c.json({ ok: true, aiEnabled: !!process.env.OPENAI_API_KEY }));
app.post('/api/analyze', (c) => analyze(c.req.raw));
app.get('/api/review', (c) => review.GET(c.req.raw));
app.post('/api/review', (c) => review.POST(c.req.raw));
app.put('/api/review', (c) => review.PUT(c.req.raw));
