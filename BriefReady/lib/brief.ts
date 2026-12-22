import {
  featureLabels,
  internalAppendix,
  isExclusion,
  isUncertain,
  type Project,
  type TaskEdit,
} from './model';
import { currentDraft, questionText, report } from './report';

const outputs = new Set([
  ...featureLabels,
  'Deliverable',
  'Project type',
  'Core features',
  'Pages',
]);

// Keep a delivery check only while its underlying confirmed decision is unchanged.
export function checklist(p: Project) {
  const tasks = report(p).resolved.flatMap((f) => {
    const original = f.decision || f.excerpts?.join(' … ') || f.quote;
    if (!outputs.has(f.label) || isUncertain(original) || isExclusion(original)) return [];
    const id = f.label;
    const edit = p.tasks?.[id]?.original === original ? p.tasks[id] : undefined;
    if (edit?.removed) return [];
    const text = edit?.text || (original.toLowerCase() === 'yes' ? id : original);
    return [{ id, original, text, done: !!edit?.done, manual: !!edit?.text || !!f.decision }];
  });
  return [...tasks, ...(p.extras || []).map((task) => ({ ...task, original: '', manual: true }))];
}

export function changeTask(
  p: Project,
  task: ReturnType<typeof checklist>[number],
  change: Partial<TaskEdit>,
): Partial<Project> {
  if (!task.original) {
    return {
      extras: (p.extras || [])
        .filter((t) => t.id !== task.id || !change.removed)
        .map((t) => (t.id === task.id ? { ...t, ...change } : t)),
    };
  }
  const { id, original } = task;
  const previous = p.tasks?.[id];
  return {
    tasks: {
      ...p.tasks,
      [id]: { ...(previous?.original === original ? previous : { original }), ...change },
    },
  };
}

export function checklistText(p: Project) {
  const tasks = checklist(p);
  return tasks.length
    ? tasks
        .map((t) => `- [${t.done ? 'x' : ' '}] ${t.text}${t.manual ? ' (manual)' : ''}`)
        .join('\n')
    : 'To be confirmed';
}

export function clientBrief(p: Project) {
  const { overview, resolved, open } = report(p);
  const draft = currentDraft(p);
  const questions = draft.questions.filter((q) => q.prompt.trim());
  return [
    `# ${p.name}`,
    `## Project summary${p.summary ? ' (edited)' : ''}\n${overview}`,
    '## Confirmed requirements\n' +
      (resolved
        .map(
          (f) =>
            `- ${f.label}: ${f.decision ? `${f.decision} (manually confirmed)` : `“${f.excerpts?.join('” … “') || f.quote}”`}`,
        )
        .join('\n') || 'None confirmed yet.'),
    `## Deliverables checklist\n${checklistText(p)}`,
    ...(open.length
      ? [
          '## Open decisions\n' +
            open
              .map(
                (f) =>
                  `- ${f.label}: To be confirmed${f.quote ? ` (source: “${f.excerpts?.join('” … “') || f.quote}”)` : ''}`,
              )
              .join('\n'),
        ]
      : []),
    ...(questions.length ? ['## ' + questionText({ ...draft, questions })] : []),
  ].join('\n\n');
}

export function internalReport(p: Project) {
  return `${clientBrief(p)}\n\n---\n\n${internalAppendix(p)}`;
}
