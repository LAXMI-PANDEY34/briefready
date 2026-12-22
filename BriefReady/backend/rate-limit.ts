import type { HttpBindings } from '@hono/node-server';
import type { MiddlewareHandler } from 'hono';
import { isIP } from 'node:net';

// Independent, bounded per-process budgets. Health checks and review polling don't
// consume the budget for writes or analysis.
export function rateLimit(perMinute: number): MiddlewareHandler<{ Bindings: HttpBindings }> {
  const counts = new Map<string, number>();
  let reset = 0;
  return async (c, next) => {
    const now = Date.now();
    if (now >= reset) {
      counts.clear();
      reset = now + 60_000;
    }
    // Trust only the last hop appended by Render, not a caller-supplied prefix.
    const forwarded =
      process.env.RENDER === 'true'
        ? c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim()
        : undefined;
    const ip =
      forwarded && isIP(forwarded) ? forwarded : (c.env?.incoming?.socket.remoteAddress ?? 'local');
    const count = counts.get(ip) ?? 0;
    if (count >= perMinute || (!count && counts.size >= 10_000)) {
      c.header('Retry-After', String(Math.ceil((reset - now) / 1000)));
      return c.json({ error: 'Too many requests' }, 429);
    }
    counts.set(ip, count + 1);
    await next();
  };
}
