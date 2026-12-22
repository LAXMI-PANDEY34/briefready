import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Pool } from 'pg';
import { z } from 'zod';
import { savedReview } from '../backend/review/schema';
import type { ResponseData, Review } from './model';

const lifetime = 30 * 24 * 60 * 60 * 1000;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

type StoredReview = {
  snapshot: Review;
  created_at: string | Date;
  owner_hash: string | null;
  reply_hash: string | null;
};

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
  initialized ??= pool
    .query(
      `
    SELECT pg_advisory_xact_lock(hashtext('briefready_reviews'));
    CREATE TABLE IF NOT EXISTS briefready_reviews (
      id uuid PRIMARY KEY,
      snapshot jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE briefready_reviews
      ADD COLUMN IF NOT EXISTS owner_hash text,
      ADD COLUMN IF NOT EXISTS reply_hash text;
  `,
    )
    .catch((error) => {
      initialized = undefined;
      throw error;
    });
  await initialized;
  return pool;
}

async function readActive(db: Pool | null, id: string): Promise<StoredReview | null> {
  if (db) {
    const { rows } = await db.query<StoredReview>(
      `SELECT snapshot, created_at, owner_hash, reply_hash FROM briefready_reviews
       WHERE id = $1 AND created_at > $2`,
      [id, new Date(Date.now() - lifetime)],
    );
    return rows[0] ?? null;
  }
  try {
    if (!(await lstat(dir)).isDirectory()) return null;
    const record = await readLocal(id);
    return record && new Date(record.created_at).getTime() + lifetime > Date.now() ? record : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function loadReview(
  id: string,
  token: string | undefined,
): Promise<Review | 'missing' | 'forbidden'> {
  const record = await readActive(await storage(), id);
  if (!record) return 'missing';
  return permitted(record, token, 'read') ? record.snapshot : 'forbidden';
}

export async function createReview(snapshot: Review) {
  const db = await storage();
  const id = randomUUID();
  const ownerToken = randomBytes(32).toString('base64url');
  const replyToken = randomBytes(32).toString('base64url');
  const created = new Date(Date.now());
  const record: StoredReview = {
    snapshot,
    created_at: created,
    owner_hash: digest(ownerToken),
    reply_hash: digest(replyToken),
  };
  if (db) {
    await db.query(
      `INSERT INTO briefready_reviews (id, snapshot, created_at, owner_hash, reply_hash)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, snapshot, created, record.owner_hash, record.reply_hash],
    );
  } else {
    await writeLocal(async () => {
      await mkdir(dir, { recursive: true });
      await writeFile(file(id), JSON.stringify(record), { flag: 'wx', mode: 0o600 });
    });
  }
  const expiresAt = new Date(created.getTime() + lifetime).toISOString();
  return { id, ownerToken, replyToken, expiresAt };
}

export type ReviewChange =
  | { action: 'reply'; reply: ResponseData }
  | { action: 'approve'; name: string }
  | { action: 'revoke' };
type Result = 'ok' | 'missing' | 'forbidden' | 'invalid' | 'conflict';

function permitted(
  record: StoredReview,
  token: string | undefined,
  action: 'read' | ReviewChange['action'],
) {
  // Pre-token reviews allow reads and replies but have no owner to authenticate.
  if (record.owner_hash === null && record.reply_hash === null) {
    return action === 'read' || action === 'reply';
  }
  if (!token) return false;
  const supplied = Buffer.from(digest(token));
  const matches = (hash: string | null) => !!hash && timingSafeEqual(Buffer.from(hash), supplied);
  if (action === 'reply' || action === 'approve') return matches(record.reply_hash);
  if (action === 'revoke') return matches(record.owner_hash);
  return matches(record.owner_hash) || matches(record.reply_hash);
}

async function changeActive(
  db: Pool | null,
  id: string,
  token: string | undefined,
  change: ReviewChange,
): Promise<Result> {
  const record = await readActive(db, id);
  if (!record) return 'missing';
  if (!permitted(record, token, change.action)) return 'forbidden';
  if (change.action === 'approve') {
    if (record.snapshot.signoff === undefined) return 'invalid';
    if (record.snapshot.approval) return 'conflict';
    record.snapshot.approval = {
      name: change.name,
      approvedAt: new Date(Date.now()).toISOString(),
    };
  }
  if (change.action === 'reply') {
    if (record.snapshot.signoff !== undefined) return 'invalid';
    const { questions } = record.snapshot;
    const { answers } = change.reply;
    const labels = new Set(questions.map((q) => q.label));
    if (
      Object.keys(answers).some((label) => !labels.has(label)) ||
      questions.some((q) => q.required !== false && !Object.hasOwn(answers, q.label))
    ) {
      return 'invalid';
    }
    record.snapshot.reply = change.reply;
  }
  if (db) {
    // Never upsert: a concurrent revoke must win over a pending reply.
    const cutoff = new Date(Date.now() - lifetime);
    const result =
      change.action === 'revoke'
        ? await db.query('DELETE FROM briefready_reviews WHERE id = $1 AND created_at > $2', [
            id,
            cutoff,
          ])
        : await db.query(
            // Postgres rechecks this predicate after waiting for another writer. Only
            // one concurrent approval can succeed, even across multiple API processes.
            `UPDATE briefready_reviews SET snapshot = $3
             WHERE id = $1 AND created_at > $2 AND NOT (snapshot ? 'approval')`,
            [id, cutoff, record.snapshot],
          );
    if (result.rowCount === 1) return 'ok';
    if (change.action === 'approve' && (await readActive(db, id))?.snapshot.approval) {
      return 'conflict';
    }
    return 'missing';
  }
  if (change.action === 'revoke') {
    await unlink(file(id));
  } else {
    const temporary = file(randomUUID());
    await writeFile(temporary, JSON.stringify(record), { flag: 'wx', mode: 0o600 });
    await rename(temporary, file(id));
  }
  return 'ok';
}

// Local development runs one API process. A purge, revoke and read-modify-rename
// must never interleave, even when a review expires while a write is pending.
let localWrites: Promise<unknown> = Promise.resolve();
function writeLocal<T>(write: () => Promise<T>) {
  const result = localWrites.then(write);
  localWrites = result.catch(() => {});
  return result;
}

const hash = z
  .string()
  .regex(/^[a-f0-9]{64}$/)
  .nullable();
const savedFile = z
  .object({
    snapshot: savedReview,
    created_at: z.string().datetime(),
    owner_hash: hash,
    reply_hash: hash,
  })
  .strict()
  .refine(({ owner_hash, reply_hash, snapshot }) =>
    owner_hash === null
      ? reply_hash === null && snapshot.signoff === undefined
      : reply_hash !== null,
  );
const reviewId = z.string().uuid();

async function readLocal(id: string): Promise<StoredReview | null> {
  const info = await lstat(file(id));
  // Skip links and files larger than any review this API could write.
  if (!info.isFile() || info.size > 1024 * 1024) return null;
  const data: unknown = JSON.parse(await readFile(file(id), 'utf8'));
  // Zod strips unknown fields in nested objects. Never treat those files as ours.
  const record = savedFile.safeParse(data);
  if (record.success) return isDeepStrictEqual(data, record.data) ? record.data : null;

  // Pre-token snapshots had no sign-off mode. Pin mtime on the first reply.
  const legacy = savedReview.safeParse(data);
  if (
    !legacy.success ||
    legacy.data.signoff !== undefined ||
    !isDeepStrictEqual(data, legacy.data)
  ) {
    return null;
  }
  return { snapshot: legacy.data, created_at: info.mtime, owner_hash: null, reply_hash: null };
}

async function purgeLocal(cutoff: number) {
  if (!(await lstat(dir)).isDirectory()) return;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const id = entry.name.slice(0, -5);
    if (!reviewId.safeParse(id).success) continue;
    try {
      const record = await readLocal(id);
      if (record && new Date(record.created_at).getTime() <= cutoff) await unlink(file(id));
    } catch (error) {
      if (!(error instanceof SyntaxError) && (error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('Could not check or remove a local review');
      }
    }
  }
}

// Best effort on first use and at most hourly thereafter. Expiry checks on reads
// and writes are independent of how often cleanup runs or whether it succeeds.
let nextPurge = 0;
async function storage() {
  const db = await database();
  const now = Date.now();
  if (now >= nextPurge) {
    nextPurge = now + 60 * 60 * 1000;
    const cutoff = now - lifetime;
    try {
      if (db) {
        await db.query('DELETE FROM briefready_reviews WHERE created_at <= $1', [new Date(cutoff)]);
      } else {
        await writeLocal(() => purgeLocal(cutoff));
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('Could not purge expired reviews');
      }
    }
  }
  return db;
}

export async function changeReview(id: string, token: string | undefined, change: ReviewChange) {
  const db = await storage();
  if (db) return changeActive(db, id, token, change);
  return writeLocal(() => changeActive(null, id, token, change));
}
