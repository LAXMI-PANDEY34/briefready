import { z } from 'zod';
import { resolve, type FormQuestion, type Project } from './model';
import { formError } from './report';

// Older projects only saved the links and the approved draft. For new forms the
// batchUpdate replies also give us stable question IDs in request order.
export type PublishedForm = NonNullable<Project['googleForm']>;

const questionId = z.string().regex(/^[\w-]{1,256}$/);
const unique = (values: string[]) => new Set(values).size === values.length;
const safeLabel = (label: string) =>
  !!label.trim() && label.length <= 50 && !(label in Object.prototype) && label !== 'prototype';
const question = z
  .strictObject({
    id: z.string().min(1).max(58),
    source: z.string().refine(safeLabel).optional(),
    priority: z.enum(['High', 'Medium', 'Low']).optional(),
    prompt: z.string().max(300),
    required: z.boolean(),
    choices: z.array(z.string().max(120)).max(12),
  })
  .refine((q) => (q.source ? q.id === `finding:${q.source}` : !q.id.startsWith('finding:')));
const snapshot = z.strictObject({
  title: z.string().max(150),
  questions: z.array(question).max(150),
});

export function createdQuestionIds(replies: unknown, count: number) {
  const parsed = z
    .array(
      z.object({
        createItem: z.object({ questionId: z.tuple([questionId]) }),
      }),
    )
    .length(count)
    .safeParse(replies);
  if (!parsed.success) return;
  const ids = parsed.data.map((r) => r.createItem.questionId[0]);
  if (unique(ids)) return ids;
}

export function publishedQuestions(form?: PublishedForm) {
  try {
    const id = form?.editUrl.match(
      /^https:\/\/docs\.google\.com\/forms\/d\/([\w-]{1,256})\/edit$/,
    )?.[1];
    if (!form || !id || form.snapshot.length > 512 * 1024) return;
    const draft = snapshot.parse(JSON.parse(form.snapshot));
    if (formError(draft) || !unique(draft.questions.map((q) => q.id))) return;
    const ids = z
      .array(questionId)
      .length(draft.questions.length)
      .optional()
      .parse(form.questionIds);
    if (ids && !unique(ids)) return;
    return { ...draft, id, ids };
  } catch {
    return;
  }
}

type PublishedQuestions = NonNullable<ReturnType<typeof publishedQuestions>>;
const remoteQuestion = z.object({
  questionId,
  required: z.boolean().optional(),
  textQuestion: z.object({ paragraph: z.boolean().optional() }).optional(),
  choiceQuestion: z
    .object({
      type: z.string(),
      options: z.array(z.object({ value: z.string().optional(), isOther: z.boolean().optional() })),
    })
    .optional(),
});
const remoteItem = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  questionItem: z.object({ question: remoteQuestion }).optional(),
});
const remoteForm = z.object({
  formId: z.string(),
  responderUri: z.string().optional(),
  items: z.array(remoteItem).max(300).default([]),
});

function unchanged(q: FormQuestion, item: z.infer<typeof remoteItem>) {
  const remote = item.questionItem?.question;
  if (
    !remote ||
    item.title !== q.prompt.trim() ||
    item.description ||
    (remote.required !== undefined && remote.required !== q.required)
  )
    return false;
  const { choiceQuestion: choice, textQuestion: text } = remote;
  if (!q.choices.length) return !choice && !!text && !text.paragraph;
  return (
    !text &&
    choice?.type === 'RADIO' &&
    choice.options.length === q.choices.length &&
    choice.options.every((option, i) => !option.isOther && option.value === q.choices[i].trim())
  );
}

type Match = { label: string; prompt: string; choices: string[]; previous?: string };
export type NotePreview = Omit<Match, 'choices'> & { value: string };
export type Submission = { submitted: string; notes: NotePreview[] };

function openLabels(p: Project) {
  const fields = [...(p.analysis?.findings ?? []), ...(p.additions ?? [])];
  const labels = fields.map((f) => f.label);
  if (!labels.every(safeLabel) || !unique(labels)) return new Set<string>();
  return new Set(
    resolve(p)
      .filter((f) => !f.resolved)
      .map((f) => f.label),
  );
}

// Never zip the live items with the current draft. Both can be reordered or
// edited independently, and answers are keyed by questionId, not itemId.
export function matchQuestions(p: Project, saved: PublishedQuestions, data: unknown) {
  const parsed = remoteForm.safeParse(data);
  if (
    !parsed.success ||
    parsed.data.formId !== saved.id ||
    (parsed.data.responderUri && parsed.data.responderUri !== p.googleForm?.responseUrl)
  )
    throw new Error('Could not verify the published Google Form. Check it in Google Forms.');
  const { items } = parsed.data;
  const matches = new Map<string, Match>();
  const open = openLabels(p);
  saved.questions.forEach((q, i) => {
    const label = q.source;
    if (!label || !open.has(label)) return;
    const prompt = q.prompt.trim();
    if (!saved.ids && saved.questions.some((other, j) => j !== i && other.prompt.trim() === prompt))
      return;
    const candidates = items.filter((item) =>
      saved.ids ? item.questionItem?.question.questionId === saved.ids[i] : item.title === prompt,
    );
    if (candidates.length !== 1 || !unchanged(q, candidates[0])) return;
    const id = candidates[0].questionItem?.question.questionId;
    if (
      !id ||
      items.some((item) => item !== candidates[0] && item.questionItem?.question.questionId === id)
    )
      return;
    matches.set(id, {
      label,
      prompt,
      choices: q.choices.map((v) => v.trim()),
      previous: p.notes?.[label],
    });
  });
  return matches;
}

const timestamp = z.string().datetime({ offset: true });
const response = z.object({
  lastSubmittedTime: timestamp.optional(),
  createTime: timestamp.optional(),
  answers: z.record(z.unknown()).default({}),
});
const answer = z.object({
  questionId: questionId.optional(),
  textAnswers: z.object({ answers: z.tuple([z.object({ value: z.string() })]) }),
});

// Review findings uses a single-line, 400-character input. Never truncate.
function validNote(value: string, choices: string[]) {
  return (
    !!value &&
    value.length <= 400 &&
    !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value) &&
    (!choices.length || choices.includes(value))
  );
}

export function previewSubmission(
  data: unknown,
  matches: Map<string, Match>,
): Submission | undefined {
  const parsed = response.safeParse(data);
  if (!parsed.success) return;
  const submitted = parsed.data.lastSubmittedTime ?? parsed.data.createTime;
  if (!submitted || !Number.isFinite(Date.parse(submitted))) return;
  const notes: NotePreview[] = [];
  for (const [id, { label, prompt, choices, previous }] of matches) {
    const field = answer.safeParse(parsed.data.answers[id]);
    if (!field.success || (field.data.questionId && field.data.questionId !== id)) continue;
    const value = field.data.textAnswers.answers[0].value.trim();
    if (validNote(value, choices)) notes.push({ label, prompt, value, previous });
  }
  return { submitted, notes };
}

// Recheck after the preview: shared-review polling can change open findings.
// Reject a stale selection as a unit rather than silently applying part of it.
export function notePatch(p: Project, selected: NotePreview[]) {
  const saved = publishedQuestions(p.googleForm);
  if (!saved || !selected.length) return;
  const open = openLabels(p);
  const notes = { ...p.notes };
  for (const { label, prompt, value, previous } of selected) {
    const q = saved.questions.find((item) => item.source === label);
    if (
      !q ||
      q.prompt.trim() !== prompt ||
      !open.delete(label) ||
      previous !== notes[label] ||
      value === previous ||
      value !== value.trim() ||
      !validNote(
        value,
        q.choices.map((v) => v.trim()),
      )
    )
      return;
    notes[label] = value;
  }
  return { notes };
}
