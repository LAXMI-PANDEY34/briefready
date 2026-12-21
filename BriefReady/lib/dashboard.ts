import type { Project } from './model';
import { currentDraft, report } from './report';

export const groups = ['Total projects', 'Needs input', 'Awaiting reply', 'Ready for review'] as const;
export type Group = (typeof groups)[number];
export type Destination = 'brief' | 'report' | 'questions' | 'alignment' | 'scope';

export function isPlaceholder(p: Project) {
  return p.autoName && !p.analysis && !p.draft.trim();
}

function summarize(project: Project) {
  const entry = (
    group: Group,
    status: string,
    action: string,
    destination: Destination,
    priority: number,
    score: number | null = null,
  ) => ({ project, group, status, action, destination, priority, score });

  if (!project.analysis)
    return entry(
      'Needs input',
      'Draft',
      project.draft.trim() ? 'Analyze the draft' : 'Add a client brief',
      'brief',
      3,
    );
  if (project.analysis.text !== project.draft.trim())
    return entry('Needs input', 'Brief edited', 'Reanalyze the brief', 'brief', 1);

  const { items: findings, open, score } = report(project);
  if (project.client && (project.client.tier !== project.tier || findings.some((item) => item.conflict)))
    return entry('Needs input', 'Client feedback', 'Compare client feedback', 'alignment', 0, score);
  if (project.share && !project.client)
    return entry('Awaiting reply', 'Awaiting reply', 'View shared review', 'alignment', 5, score);
  if (open.length) {
    const count = project.form ? currentDraft(project).questions.length : open.length;
    if (!count) return entry('Needs input', 'In progress', 'Review open findings', 'report', 2, score);
    return entry(
      'Needs input',
      'In progress',
      `Review ${count} follow-up ${count === 1 ? 'question' : 'questions'}`,
      'questions',
      2,
      score,
    );
  }
  return entry('Ready for review', 'Ready for review', 'Review the proposed scope', 'scope', 4, score);
}

export function dashboardData(projects: Project[]) {
  const entries = projects.filter((p) => !isPlaceholder(p)).map(summarize);
  const counts = groups.map((group, index) =>
    index === 0 ? entries.length : entries.filter((entry) => entry.group === group).length,
  );
  const queue = entries
    .filter((entry) => entry.group === 'Needs input')
    .sort((a, b) => a.priority - b.priority);
  return { entries, counts, queue };
}
