import { z } from 'zod';
import { types } from '@/lib/model';
import { currencies } from '@/lib/scope';
import { changeReview, createReview, loadReview, type ReviewChange } from '@/lib/review-store';

// Only share the snapshot, never the raw brief or the developer's own answers.
const price = z
  .number()
  .min(0)
  .max(999999999)
  .refine((value) => Number(value.toFixed(2)) === value)
  .nullable();
const scope = z.object({
  kind: z.enum(types),
  brand: z.string().trim().min(1).max(100),
  headline: z.string().trim().min(1).max(60),
  about: z.string().max(300),
  contact: z.string().max(180),
  currency: z.string().refine((code) => currencies.includes(code)),
  packages: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(24),
        demo: z.number().int().min(0).max(2).optional(),
        price,
        days: z.number().int().min(1).max(3650).nullable(),
        features: z.array(z.string().trim().min(1).max(80)).min(1).max(30),
      }),
    )
    .length(3)
    .refine((items) => new Set(items.map((item) => item.name.toLowerCase())).size === items.length),
  items: z
    .array(z.object({ name: z.string().trim().min(1).max(50), price }))
    .min(1)
    .max(12),
});
const schema = z.object({
  scope: scope.optional(),
  name: z.string().min(1).max(100),
  kind: z.enum(types),
  brand: z.string().max(100),
  questions: z
    .array(
      z.object({
        label: z
          .string()
          .trim()
          .min(1)
          .max(50)
          .refine((label) => !(label in Object.prototype)),
        question: z.string().trim().min(1).max(300),
        required: z.boolean().optional(),
        choices: z.array(z.string().trim().min(1).max(120)).max(12),
      }),
    )
    .max(50)
    .refine((questions) => new Set(questions.map((q) => q.label)).size === questions.length),
});
const invalid = () => Response.json({ error: 'Invalid review' }, { status: 400 });
const forbidden = () => Response.json({ error: 'Permission denied' }, { status: 403 });
const bearerToken = (req: Request) =>
  req.headers.get('authorization')?.match(/^Bearer +([\w-]{43})$/i)?.[1];
const missing = () => Response.json({ error: 'Review not found' }, { status: 404 });
function unavailable(error: unknown) {
  // A 404 would make the workspace discard a valid link. Don't log credentials or review content.
  console.error(
    'Review storage unavailable:',
    (error as NodeJS.ErrnoException)?.code ?? 'check DATABASE_URL',
  );
  return Response.json({ error: 'Review storage unavailable' }, { status: 503 });
}
function reviewId(req: Request) {
  return z.string().uuid().safeParse(new URL(req.url).searchParams.get('id'));
}

export async function POST(req: Request) {
  const data = schema.safeParse(await req.json().catch(() => null));
  if (!data.success) return invalid();
  try {
    return Response.json(await createReview(data.data), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return unavailable(error);
  }
}

export async function GET(req: Request) {
  const id = reviewId(req);
  if (!id.success) return missing();
  try {
    const review = await loadReview(id.data, bearerToken(req));
    if (review === 'missing') return missing();
    if (review === 'forbidden') return forbidden();
    return Response.json(review, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return unavailable(error);
  }
}

async function change(req: Request, operation: ReviewChange) {
  const id = reviewId(req);
  if (!id.success) return missing();
  try {
    const result = await changeReview(id.data, bearerToken(req), operation);
    if (result === 'missing') return missing();
    if (result === 'invalid') return invalid();
    if (result === 'forbidden') return forbidden();
    return Response.json({ ok: true });
  } catch (error) {
    return unavailable(error);
  }
}

export async function PUT(req: Request) {
  const data = z
    .object({
      tier: z.number().int().min(0).max(2),
      answers: z.record(z.string().trim().min(1).max(400)),
    })
    .safeParse(await req.json().catch(() => null));
  return data.success ? change(req, { action: 'reply', reply: data.data }) : invalid();
}

export function DELETE(req: Request) {
  return change(req, { action: 'revoke' });
}
