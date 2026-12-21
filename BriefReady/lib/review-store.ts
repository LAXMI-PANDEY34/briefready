import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import type { Review } from './model';

// Keep runtime data relative to the server's working directory, outside the build assets.
const dir = '.data';
const file = (id: string) => path.format({ dir, name: id, ext: '.json' });
let pool: Pool | undefined;
let initialized: Promise<unknown> | undefined;

async function database() {
  const connection = process.env.DATABASE_URL?.trim();
  if (!connection) {
    // Render's ephemeral filesystem cannot retain reviews across deploys.
    if (process.env.RENDER === 'true') throw new Error('DATABASE_URL is required on Render');
    return null;
  }
  if (!pool) {
    const url = new URL(connection);
    // Render's private dpg-… hostname uses a self-signed certificate. Require TLS
    // there; keep full certificate verification for public database endpoints.
    if (process.env.RENDER === 'true' && /^dpg-[a-z0-9-]+$/.test(url.hostname)) {
      url.searchParams.set('uselibpqcompat', 'true');
      url.searchParams.set('sslmode', 'require');
    } else if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      url.searchParams.set('sslmode', 'verify-full');
    }
    pool = new Pool({
      connectionString: url.href,
      max: 3,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 5000,
      allowExitOnIdle: true,
    });
    pool.on('error', () => console.error('Lost an idle review database connection'));
  }
  // Serialize simultaneous cold starts in one implicit Postgres transaction.
  initialized ??= pool.query(`
    SELECT pg_advisory_xact_lock(hashtext('briefready_reviews'));
    CREATE TABLE IF NOT EXISTS briefready_reviews (
      id uuid PRIMARY KEY,
      snapshot jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `).catch((error) => {
    initialized = undefined;
    throw error;
  });
  await initialized;
  return pool;
}

export async function loadReview(id: string): Promise<Review | null> {
  const db = await database();
  if (db) {
    const { rows } = await db.query<{ snapshot: Review }>(
      'SELECT snapshot FROM briefready_reviews WHERE id = $1', [id],
    );
    return rows[0]?.snapshot ?? null;
  }
  try {
    return JSON.parse(await readFile(file(id), 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function createReview(review: Review) {
  const id = randomUUID();
  const db = await database();
  if (db) {
    await db.query('INSERT INTO briefready_reviews (id, snapshot) VALUES ($1, $2)', [id, review]);
  } else {
    await mkdir(dir, { recursive: true });
    await writeFile(file(id), JSON.stringify(review), { flag: 'wx' });
  }
  return id;
}

export async function updateReview(id: string, review: Review) {
  const db = await database();
  if (db) {
    const result = await db.query('UPDATE briefready_reviews SET snapshot = $2 WHERE id = $1', [id, review]);
    return result.rowCount === 1;
  }
  const temporary = file(randomUUID());
  await writeFile(temporary, JSON.stringify(review));
  await rename(temporary, file(id));
  return true;
}
