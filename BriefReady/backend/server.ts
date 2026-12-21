import { serve } from '@hono/node-server';
import { app } from './app';

const hostname = process.env.RENDER === 'true' ? '0.0.0.0' : process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4000);

const server = serve({ fetch: app.fetch, hostname, port }, ({ port }) => {
  console.log(`BriefReady API listening on ${hostname}:${port}`);
});

process.once('SIGTERM', () => server.close());
