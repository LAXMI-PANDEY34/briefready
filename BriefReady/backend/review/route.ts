import { z } from 'zod';
import { changeReview, createReview, loadReview, type ReviewChange } from '@/lib/review-store';
import { approve, newReview, reply } from './schema';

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
  const data = newReview.safeParse(await req.json().catch(() => null));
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
    if (result === 'conflict') {
      return Response.json({ error: 'Already approved' }, { status: 409 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return unavailable(error);
  }
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);
  if (body && typeof body === 'object' && 'approval' in body) {
    const data = approve.safeParse(body);
    if (!data.success) return invalid();
    return change(req, { action: 'approve', name: data.data.approval.name });
  }
  const data = reply.safeParse(body);
  return data.success ? change(req, { action: 'reply', reply: data.data }) : invalid();
}

export function DELETE(req: Request) {
  return change(req, { action: 'revoke' });
}
