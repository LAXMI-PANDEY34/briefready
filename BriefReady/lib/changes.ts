import { featureLabels, isExclusion, resolve, type Analysis, type Project } from './model';
import { newVersion } from './workspace';
import { checklist } from './brief';

export type ScopeChange = {
  label: string;
  type: 'Additional work' | 'Changed' | 'Clarify' | 'New detail' | 'Exclusion' | 'Not restated';
  before: string;
  after: string;
};

type Field = ReturnType<typeof resolve>[number];
function value(f?: Field) {
  if (!f) return '';
  if (f.resolved && f.decision) return f.decision;
  // Never copy a private comparison or a span of intervening messages into a change note.
  return f.excerpts?.join(' … ') || f.quote;
}

function normalize(label: string, text: string) {
  const base = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (label === 'Page count') return base.replace(/[ -]pages?$/, '');
  if (label === 'Budget') return base.replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  return base;
}

export function compareScope(previous: Project, current: Project, followUp = false) {
  const old = new Map(resolve(previous).map((f) => [f.label, f]));
  const changes: ScopeChange[] = [];
  for (const item of resolve(current)) {
    const label = item.label;
    const prior = old.get(label);
    const before = value(prior),
      after = value(item);
    if (!after) continue;
    old.delete(label);
    if (
      prior &&
      normalize(label, before) === normalize(label, after) &&
      prior.current === item.current
    )
      continue;
    const work =
      featureLabels.includes(label) ||
      ['Project type', 'Deliverable', 'Core features', 'Pages', 'Page count'].includes(label);
    const type = isExclusion(after)
      ? 'Exclusion'
      : !item.resolved
        ? 'Clarify'
        : work && (!prior?.resolved || isExclusion(before))
          ? 'Additional work'
          : before
            ? 'Changed'
            : 'New detail';
    changes.push({ label, type, before, after });
  }
  // An incremental message does not have to repeat the baseline. Even a revised
  // brief's silence is not positive evidence that a deliverable was cancelled.
  if (!followUp)
    for (const [label, prior] of old) {
      if (value(prior))
        changes.push({ label, type: 'Not restated', before: value(prior), after: '' });
    }
  if (!followUp) {
    const tasks = new Map(checklist(previous).map((t) => [t.id, t.text]));
    for (const task of checklist(current)) {
      const before = tasks.get(task.id) || '';
      tasks.delete(task.id);
      if (task.text !== before && !changes.some((c) => c.label === task.id))
        changes.push({
          label: 'Deliverable',
          before,
          after: task.text,
          type: before ? 'Changed' : 'Additional work',
        });
    }
    for (const [id, before] of tasks)
      if (!changes.some((c) => c.label === id))
        changes.push({ label: 'Deliverable', before, after: '', type: 'Not restated' });
    if (previous.summary !== current.summary)
      changes.push({
        label: 'Edited summary',
        before: previous.summary || '',
        after: current.summary || '',
        type: 'Changed',
      });
  }
  return changes;
}

export function asMessage(analysis: Analysis): Project {
  return { id: 'preview', name: 'Follow-up', answers: {}, tier: 1, draft: analysis.text, analysis };
}

export function changeNote(changes: ScopeChange[]) {
  return [
    'Could you confirm these differences before we update the scope?',
    ...changes.map(
      ({ label, before, after, type }) =>
        `• ${label} (${type}): ${before || 'Not specified'} → ${after || 'Not restated'}`,
    ),
    'Let’s agree on any impact on delivery and budget before proceeding.',
  ].join('\n');
}

export function followUpVersion(p: Project, message: Analysis, id: string) {
  const base = p.analysis!;
  const prefix = base.text + '\n\n';
  const text = prefix + message.text;
  if (text.length > 3000) throw new Error('Combined message is too long.');
  const changes = compareScope(p, asMessage(message), true);
  const labels = new Set(changes.map((c) => c.label));
  const additions = message.findings
    .filter((f) => labels.has(f.label))
    .map((f) => ({
      ...f,
      start: prefix.length + f.start,
      status: 'Unclear' as const,
      reason:
        'This is a proposed change from a later message. Confirm it before including it in the brief.',
    }));
  const findings = [...base.findings.filter((f) => !labels.has(f.label)), ...additions];
  if (findings.length + (p.additions || []).filter((f) => !labels.has(f.label)).length > 50)
    throw new Error('This version would exceed 50 findings.');
  const analysis = { ...base, text, findings, engine: message.engine };
  const [fresh, old] = newVersion(p, analysis, id, true);
  const answers = { ...p.answers };
  // Neither dropping an old client reply nor appending new evidence should silently
  // turn a disputed decision back into a confirmed one.
  const reopen = new Set(p.reopen);
  // A revised page count also calls the last agreed list of pages into question.
  if (
    labels.has('Page count') &&
    !labels.has('Pages') &&
    resolve(p).some((f) => f.label === 'Pages' && f.resolved)
  )
    reopen.add('Pages');
  for (const field of resolve(p)) if (!field.resolved && field.reply) reopen.add(field.label);
  for (const label of [...labels, ...reopen]) delete answers[label];
  const next: Project = {
    ...fresh,
    name: p.name,
    answers,
    reopen: [...reopen],
    notes: p.notes,
    expectations: p.expectations,
    tasks: p.tasks,
    extras: p.extras,
    omitted: p.omitted?.filter((label) => !labels.has(label)),
    additions: p.additions?.filter((f) => !labels.has(f.label)),
    form: p.form && {
      ...p.form,
      reviewedIds: p.form.reviewedIds.filter(
        (key) =>
          !labels.has(key.slice('finding:'.length)) || p.form!.questions.some((q) => q.id === key),
      ),
    },
  };
  return [next, old];
}
