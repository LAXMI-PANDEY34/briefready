import { z } from 'zod';
import { types } from '@/lib/model';
import { currencies } from '@/lib/scope';
import { createReview, loadReview, updateReview } from '@/lib/review-store';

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
        label: z.string().max(50),
        question: z.string().max(220),
        choices: z.array(z.string().max(80)).max(8),
      }),
    )
    .max(50),
});
const invalid = () => Response.json({ error: 'Invalid review' }, { status: 400 });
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
    return Response.json({ id: await createReview(data.data) });
  } catch (error) {
    return unavailable(error);
  }
}

export async function GET(req: Request) {
  const id = reviewId(req);
  if (!id.success) return missing();
  try {
    const review = await loadReview(id.data);
    return review ? Response.json(review, { headers: { 'Cache-Control': 'no-store' } }) : missing();
  } catch (error) {
    return unavailable(error);
  }
}

export async function PUT(req: Request) {
  const id = reviewId(req);
  const data = z
    .object({
      tier: z.number().int().min(0).max(2),
      answers: z.record(z.string().trim().min(1).max(400)),
    })
    .safeParse(await req.json().catch(() => null));
  if (!id.success || !data.success) return invalid();
  try {
    const review = await loadReview(id.data);
    const answers = data.data.answers;
    if (
      !review ||
      Object.keys(answers).length !== review.questions.length ||
      review.questions.some((q) => !Object.hasOwn(answers, q.label))
    )
      return invalid();
    const saved = await updateReview(id.data, { ...review, reply: data.data });
    return saved ? Response.json({ ok: true }) : invalid();
  } catch (error) {
    return unavailable(error);
  }
}
