import {
  FormDraft,
  Project,
  resolve,
  Status,
  featureLabels,
  isExclusion,
  priorityFor,
  detachReview,
} from './model';
import { choicesFor, type Scope } from './scope';

// Refresh generated options, preserving manual choices, deleted questions and edited wording.
export function updateScope(p: Project, scope: Scope): Partial<Project> {
  const form = p.form && {
    ...p.form,
    questions: p.form.questions.map((q) => {
      if (q.source !== 'Budget' && q.source !== 'Timeline') return q;
      const field = p.analysis?.findings.find((f) => f.label === q.source);
      if (!field || JSON.stringify(q.choices) !== JSON.stringify(choicesFor(field, p.scope)))
        return q;
      return { ...q, choices: choicesFor(field, scope) };
    }),
  };
  return { scope, form, ...detachReview(p) };
}

export const statuses: Status[] = ['Confirmed', 'Unclear', 'Missing'];
export function report(p: Project) {
  const items = resolve(p);
  const resolved = items.filter((f) => f.resolved);
  const open = items.filter((f) => !f.resolved);
  const score = items.length ? Math.round((resolved.length / items.length) * 100) : 0;
  const value = (label: string) => {
    const item = resolved.find((f) => f.label === label);
    return item?.decision || item?.excerpts?.join(' … ') || item?.quote;
  };
  // Only source-backed details belong here. Prototype brands and prices are illustrative.
  const kind = value('Project type') || value('Deliverable');
  const business = value('Business name');
  const type =
    kind &&
    /^(?:web ?site|landing page|mobile app|web app|app|online store|dashboard|portal|portfolio website)$/i.test(
      kind,
    )
      ? `Build ${/^[aeiou]/i.test(kind) ? 'an' : 'a'} ${kind.toLowerCase()}`
      : kind
        ? kind[0].toUpperCase() + kind.slice(1)
        : 'Project';
  const details = new Set([
    'Business name',
    'Project type',
    'Deliverable',
    'Timeline',
    'Budget',
    'Content owner',
    'Visual style',
    'Acceptance criteria',
  ]);
  const features = resolved
    .filter(
      (f) =>
        !details.has(f.label) &&
        !isExclusion(f.decision || f.quote) &&
        (featureLabels.includes(f.label) ||
          ['Page count', 'Pages', 'Core features'].includes(f.label)),
    )
    .map((f) =>
      f.label === 'Page count' || f.label === 'Pages' || f.label === 'Core features'
        ? (f.decision || f.excerpts?.join(' … ') || f.quote).replace(/(\d+)-page\b/i, '$1 pages')
        : f.label.toLowerCase(),
    );
  const list = new Intl.ListFormat('en', { type: 'conjunction' });
  const selected = features.slice(0, 4);
  const remaining = features.length - selected.length;
  if (remaining)
    selected.push(`${remaining} more ${remaining === 1 ? 'requirement' : 'requirements'}`);
  const summary =
    [
      type + (business ? ` for ${business}` : ''),
      selected.length ? ` with ${list.format(selected)}` : '',
    ]
      .join('')
      .replace(/\.$/, '') + '.';
  const overview =
    !kind && !business && !features.length
      ? 'The requested deliverable needs clarification.'
      : summary;
  return {
    items,
    resolved,
    open,
    score,
    overview: p.summary?.trim() || overview,
    generated: overview,
  };
}

export function draftQuestions(p: Project): FormDraft {
  const { open } = report(p);
  const rank = { High: 0, Medium: 1, Low: 2 };
  open.sort(
    (a, b) => rank[priorityFor(a.label, a.conflict)] - rank[priorityFor(b.label, b.conflict)],
  );
  return {
    title: `${p.name} — Follow-up questions`,
    questions: open.map((f) => ({
      priority: priorityFor(f.label, f.conflict),
      id: `finding:${f.label}`,
      source: f.label,
      prompt: f.question || `Could you clarify ${f.label.toLowerCase()}?`,
      choices: [...f.choices],
      required: true,
    })),
  };
}

// Persist the developer's edits and omissions. Resolved fields leave the form,
// but restoring an open decision does not discard its custom wording.
export function currentDraft(p: Project): FormDraft {
  const defaults = draftQuestions(p);
  if (!p.form) return defaults;
  const open = new Set(defaults.questions.map((q) => q.id));
  return {
    title: p.form.title,
    questions: [
      ...p.form.questions
        .filter((q) => !q.source || open.has(q.id))
        .map((q) => (q.priority ? q : { ...q, priority: priorityFor(q.source || '') })),
      ...defaults.questions.filter((q) => !p.form!.reviewedIds.includes(q.id)),
    ],
  };
}

export function saveDraft(p: Project, draft: FormDraft) {
  const ids = draftQuestions(p).questions.map((q) => q.id);
  const hidden = p.form?.questions.filter((q) => q.source && !ids.includes(q.id)) || [];
  return {
    ...draft,
    questions: [...draft.questions, ...hidden],
    reviewedIds: Array.from(new Set([...(p.form?.reviewedIds || []), ...ids])),
  };
}

export function alignmentFields(p: Project) {
  const fields = resolve(p);
  if (p.share && p.sharedQuestions) {
    // Keep matching answers to the exact labels and wording already sent.
    return p.sharedQuestions.flatMap((q) => {
      const item = fields.find((f) => f.label === q.label);
      return item ? [{ ...item, ...q }] : [];
    });
  }
  const draft = currentDraft(p);
  return draft.questions.flatMap((q) => {
    const item = fields.find((f) => f.label === q.source);
    return item && q.prompt.trim()
      ? [{ ...item, question: q.prompt, choices: q.choices, required: q.required }]
      : [];
  });
}

export function formError(draft: FormDraft) {
  if (!draft.title.trim()) return 'Give your form a title.';
  if (!draft.questions.length) return 'Add at least one question.';
  for (const [index, q] of draft.questions.entries()) {
    if (!q.prompt.trim()) return `Enter the text for question ${index + 1}.`;
    const choices = q.choices.map((c) => c.trim().toLowerCase());
    if (
      choices.length &&
      (choices.length < 2 || choices.includes('') || new Set(choices).size !== choices.length)
    )
      return `Question ${index + 1} needs at least two distinct, non-empty options.`;
  }
  return '';
}

export function questionText(draft: FormDraft) {
  return [
    draft.title,
    ...draft.questions.map(
      (q, i) =>
        `${i + 1}. ${q.prompt}${q.required ? '' : ' (optional)'}${q.choices.length ? '\n' + q.choices.map((v) => '• ' + v).join('\n') : ''}`,
    ),
  ].join('\n\n');
}
