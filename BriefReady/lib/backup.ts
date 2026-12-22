import { z } from 'zod';
import type { SavedTemplate } from '../components/Templates';
import { types, type Project } from './model';
import { formError } from './report';
import { currencies } from './scope';

export type BackupData = { projects: Project[]; profile: string; templates: SavedTemplate[] };
export type Backup = {
  format: 'briefready.workspace';
  version: 1;
  savedAt: string;
  data: BackupData;
};
export const maxBackupBytes = 4 * 1024 * 1024;
export class BackupError extends Error {}

const text = (max: number) => z.string().max(max);
const required = (max: number) => text(max).refine((value) => !!value.trim());
const uuid = z.string().uuid();
const tier = z.number().int().min(0).max(2);
const timestamp = z.string().datetime();
const unique = (values: string[]) => new Set(values).size === values.length;
const uniqueIds = (items: { id: string }[]) => unique(items.map(({ id }) => id));
// Findings are also used as keys in plain JS objects (including inherited property lookups).
const label = required(50).refine((key) => !(key in Object.prototype) && key !== 'prototype');
const answers = z.record(label, text(400));
const choices = z.array(text(120)).max(12);
const finding = z.strictObject({
  label,
  status: z.enum(['Confirmed', 'Unclear', 'Missing']),
  quote: text(3000),
  excerpts: z.array(required(3000)).max(1000).optional(),
  reason: text(3000).optional(),
  start: z.number().int().min(-1).max(3000),
  question: text(300),
  choices,
});
const analysis = z
  .strictObject({
    text: required(3000),
    kind: z.enum(types),
    brand: text(3000),
    engine: required(100),
    findings: z.array(finding).max(100),
  })
  .refine((a) =>
    a.findings.every((f) =>
      f.status === 'Missing'
        ? f.start === -1 && !f.quote
        : f.start >= 0 && !!f.quote && a.text.startsWith(f.quote, f.start),
    ),
  );

// Keep these limits aligned with ScopeEditor and the public review schema.
const price = z
  .number()
  .min(0)
  .max(999999999)
  .refine((n) => Number(n.toFixed(2)) === n)
  .nullable();
const option = z.strictObject({
  name: required(24),
  demo: tier.optional(),
  price,
  days: z.number().int().min(1).max(3650).nullable(),
  features: z.array(required(80)).min(1).max(30),
});
const scope = z.strictObject({
  kind: z.enum(types),
  brand: required(100),
  headline: required(60),
  about: text(300),
  contact: text(180),
  currency: text(3).refine((code) => currencies.includes(code)),
  packages: z
    .array(option)
    .length(3)
    .refine((items) => unique(items.map((item) => item.name.trim().toLowerCase()))),
  items: z
    .array(z.strictObject({ name: required(50), price }))
    .min(1)
    .max(12),
});

const token = z.string().regex(/^[\w-]{43}$/);
const access = z.strictObject({ id: uuid, ownerToken: token, expiresAt: timestamp });
const sharedQuestion = z.strictObject({
  label,
  question: required(300),
  choices,
  required: z.boolean().optional(),
});
// Editable drafts may still have blank fields. Only created Google Forms have live URLs.
const question = z
  .strictObject({
    id: required(58),
    source: label.optional(),
    priority: z.enum(['High', 'Medium', 'Low']).optional(),
    prompt: text(300),
    choices,
    required: z.boolean(),
  })
  .refine((q) => (q.source ? q.id === `finding:${q.source}` : uuid.safeParse(q.id).success));
const draft = z.strictObject({
  title: text(150),
  questions: z.array(question).max(150).refine(uniqueIds),
});
const form = draft
  .extend({
    reviewedIds: z.array(text(58).startsWith('finding:')).max(150).refine(unique),
  })
  .refine((saved) => saved.questions.every((q) => !q.source || saved.reviewedIds.includes(q.id)));
const googleForm = z
  .strictObject({
    editUrl: z.string().regex(/^https:\/\/docs\.google\.com\/forms\/d\/[\w-]{1,256}\/edit$/),
    responseUrl: z
      .string()
      .regex(/^https:\/\/docs\.google\.com\/forms\/d\/(?:e\/)?[\w-]{1,256}\/viewform$/),
    snapshot: text(512 * 1024),
    questionIds: z
      .array(z.string().regex(/^[\w-]{1,256}$/))
      .max(150)
      .refine(unique)
      .optional(),
  })
  .refine(({ snapshot, questionIds }) => {
    // FollowUp compares this exact string, while response import reads the published question order.
    const published = draft.parse(parseJson(snapshot));
    return (
      !formError(published) && (!questionIds || questionIds.length === published.questions.length)
    );
  });
const task = z.strictObject({
  original: text(3000),
  text: text(200).optional(),
  done: z.boolean().optional(),
  removed: z.boolean().optional(),
});
const extra = z.strictObject({ id: uuid, text: required(200), done: z.boolean() });
const approval = z.strictObject({
  name: text(120).refine((s) => s.trim().length >= 2 && !/[\p{Cc}\p{Cs}]/u.test(s)),
  approvedAt: timestamp,
});
const signoffText = required(45000).refine(
  (s) => !/[\p{Cc}\p{Cs}]/u.test(s.replace(/[\r\n\t]/g, '')),
);
const signoff = access.extend({
  replyToken: token,
  text: signoffText,
  approval: approval.optional(),
});
const receipt = z.strictObject({ id: uuid, text: signoffText, approval });
const projectId = z.union([uuid, z.literal('first'), z.literal('sample')]);
const project = z
  .strictObject({
    id: projectId,
    previousId: projectId.optional(),
    signoff: signoff.optional(),
    receipts: z.array(receipt).max(1000).refine(uniqueIds).optional(),
    name: required(70),
    draft: text(3000),
    analysis: analysis.nullable(),
    tier,
    answers,
    expectations: answers.optional(),
    notes: answers.optional(),
    reopen: z.array(label).max(100).optional(),
    omitted: z.array(label).max(100).optional(),
    summary: text(1200).optional(),
    additions: z.array(finding).max(50).optional(),
    tasks: z.record(label, task).optional(),
    extras: z.array(extra).max(1000).refine(uniqueIds).optional(),
    autoName: z.boolean().optional(),
    scope: scope.optional(),
    share: uuid.optional(),
    reviewAccess: access.extend({ replyToken: token }).optional(),
    priorReviews: z.array(access).max(1000).optional(),
    sharedQuestions: z
      .array(sharedQuestion)
      .max(50)
      .refine((items) => unique(items.map((q) => q.label)))
      .optional(),
    client: z.strictObject({ tier, answers }).optional(),
    form: form.optional(),
    googleForm: googleForm.optional(),
  })
  .refine((p) => {
    // Legacy shares predate owner keys. Never attach a key to a different link.
    if (p.previousId === p.id || (p.signoff && p.signoff.ownerToken === p.signoff.replyToken))
      return false;
    if (
      p.reviewAccess &&
      (p.reviewAccess.id !== p.share || p.reviewAccess.ownerToken === p.reviewAccess.replyToken)
    )
      return false;
    if (!p.analysis && (p.share || p.priorReviews?.length || p.signoff || p.receipts?.length))
      return false;
    if (!p.share && (p.sharedQuestions || p.client)) return false;
    const fields = [...(p.analysis?.findings || []), ...(p.additions || [])];
    return unique(fields.map((f) => f.label));
  });
const template = z.strictObject({
  id: uuid,
  title: required(70),
  text: required(3000).refine((s) => s.trim().length >= 3),
});
const schema: z.ZodType<Backup> = z.strictObject({
  format: z.literal('briefready.workspace'),
  version: z.literal(1),
  savedAt: timestamp,
  data: z.strictObject({
    projects: z
      .array(project)
      .min(1)
      .max(1000)
      .refine(uniqueIds)
      .refine((items) =>
        unique(
          items.flatMap((p) => [
            ...(p.share ? [p.share] : []),
            ...(p.signoff ? [p.signoff.id] : []),
            ...(p.priorReviews || []).map((link) => link.id),
          ]),
        ),
      ),
    profile: text(70),
    templates: z.array(template).max(1000).refine(uniqueIds),
  }),
});

export function checkBackupSize(bytes: number) {
  if (bytes > maxBackupBytes) throw new BackupError('Workspace backups are limited to 4 MiB.');
}

// Bound validation work before Zod allocates per-element errors for untrusted arrays.
function parseJson(json: string) {
  let nodes = 0;
  return JSON.parse(json, (key, value) => {
    if (key === '__proto__' || ++nodes > 150000 || (Array.isArray(value) && value.length > 1000))
      throw new Error();
    return value;
  });
}

export function parseBackup(json: string): Backup {
  checkBackupSize(new TextEncoder().encode(json).length);
  try {
    const raw = parseJson(json);
    schema.parse(raw);
    // Strict schemas validate without coercion. Preserve original key order for form snapshot equality.
    return raw;
  } catch {
    throw new BackupError('Invalid or unsupported BriefReady backup. No data was replaced.');
  }
}

// Use the same strict UTF-8 decoder for local files and Drive. Check actual
// bytes too: Drive metadata could be stale by the time we read the file.
export async function readBackupStream(
  stream: ReadableStream<Uint8Array> | null,
  expectedSize: number,
) {
  checkBackupSize(expectedSize);
  if (!stream) throw new BackupError('No backup data received.');
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let json = '';
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      checkBackupSize(size);
      json += decoder.decode(chunk.value, { stream: true });
    }
    return parseBackup(json + decoder.decode());
  } catch (error) {
    await reader.cancel().catch(() => {});
    if (error instanceof BackupError) throw error;
    throw new BackupError('Could not read the backup. Check the file or connection.');
  }
}

export function serializeBackup(data: BackupData) {
  const json = JSON.stringify({
    format: 'briefready.workspace',
    version: 1,
    savedAt: new Date().toISOString(),
    data,
  });
  parseBackup(json); // Do not replace a good backup with one that cannot be restored.
  return json;
}
