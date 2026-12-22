import { projectTitle, type Analysis, type Project } from './model';

// Earlier workspaces stored private Alignment guesses in the accepted-answer slot.
export function migrateProject(project: Project, version?: number): Project {
  if (version === 2) return project;
  return {
    ...project,
    notes: { ...project.answers, ...project.notes },
    expectations: { ...project.answers, ...project.expectations },
    answers: {},
  };
}

export function hasManualWork(p: Project) {
  return !!(
    p.summary ||
    p.form ||
    p.tasks ||
    p.extras?.length ||
    p.share ||
    p.priorReviews?.length ||
    p.googleForm ||
    p.scope ||
    p.tier !== 1 ||
    p.additions?.length ||
    p.omitted?.length ||
    p.reopen?.length ||
    Object.keys(p.answers).length ||
    Object.keys(p.notes || {}).length ||
    Object.keys(p.expectations || {}).length
  );
}

export function newVersion(
  p: Project,
  analysis: Analysis,
  id: string,
  keepScope: boolean,
): Project[] {
  const previous = { ...p, draft: p.analysis!.text, name: `${p.name.slice(0, 57)} (previous)` };
  const fresh: Project = {
    id,
    name: p.autoName ? projectTitle(analysis) : p.name,
    autoName: p.autoName,
    analysis,
    draft: analysis.text,
    answers: {},
    tier: keepScope ? p.tier : 1,
    ...(keepScope && { scope: p.scope }),
  };
  return [fresh, previous];
}
