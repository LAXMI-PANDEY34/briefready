import { z } from 'zod';
import { analyze } from '@/lib/analyze';

export async function POST(request: Request) {
  const input = z
    .object({ text: z.string().trim().min(3).max(3000) })
    .safeParse(await request.json().catch(() => null));
  if (!input.success)
    return Response.json({ error: 'Enter a brief of 3 to 3,000 characters.' }, { status: 400 });
  return Response.json(await analyze(input.data.text));
}
