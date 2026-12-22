import { z } from 'zod';
import { types } from '@/lib/model';
import { currencies } from '@/lib/scope';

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
const snapshot = z.object({
  scope: scope.optional(),
  name: z.string().min(1).max(100),
  kind: z.enum(types),
  brand: z.string().max(100),
  // Validate without trimming or otherwise changing the final text being approved.
  signoff: z
    .string()
    .max(45_000)
    .refine((text) => !!text.trim() && !/[\p{Cc}\p{Cs}]/u.test(text.replace(/[\r\n\t]/g, '')))
    .optional(),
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
const validMode = (review: z.infer<typeof snapshot>) =>
  review.signoff === undefined || (!review.scope && review.questions.length === 0);

// Strip private fields and any supplied reply or approval at creation.
export const newReview = snapshot.refine(validMode);
export const reply = z.object({
  tier: z.number().int().min(0).max(2),
  answers: z.record(z.string().trim().min(1).max(400)),
});
const signer = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .refine((name) => !/[\p{Cc}\p{Cs}]/u.test(name));
export const approve = z
  .object({ approval: z.object({ name: signer, approved: z.literal(true) }) })
  .strict();

// Cleanup must recognize existing snapshots, not silently strip unrelated file contents.
export const savedReview = snapshot
  .extend({
    reply: reply.optional(),
    approval: z.object({ name: signer, approvedAt: z.string().datetime() }).optional(),
  })
  .strict()
  .refine(validMode)
  .refine((review) => (review.signoff === undefined ? !review.approval : !review.reply));
