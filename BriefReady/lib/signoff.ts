import { checklist } from './brief';
import { isUncertain, isExclusion, type Approval, type Project } from './model';
import { report } from './report';

// A sign-off covers scope, not delivery progress, personal notes, questions,
// or any unagreed estimate from the simulator. Compare the exact text sent.
export function finalBrief(p: Project) {
  const { overview, resolved, open } = report(p);
  const tasks = checklist(p);
  if (
    open.length ||
    !resolved.length ||
    !tasks.length ||
    tasks.some((t) => isUncertain(t.text) || isExclusion(t.text))
  )
    return '';
  return [
    p.name,
    overview,
    'Confirmed requirements\n' +
      resolved
        .map((f) => `• ${f.label}: ${f.decision || f.excerpts?.join(' … ') || f.quote}`)
        .join('\n'),
    'Deliverables\n' + tasks.map((t) => `• ${t.text}`).join('\n'),
  ].join('\n\n');
}

export function signoffStatus(p: Project) {
  if (!p.signoff) return 'Client sign-off';
  if (p.draft.trim() !== p.analysis?.text || p.signoff.text !== finalBrief(p))
    return 'Earlier sign-off';
  return p.signoff.approval ? 'Brief approved' : 'Awaiting sign-off';
}

export function closeSignoff(p: Project): Partial<Project> {
  const link = p.signoff;
  if (!link?.approval) return { signoff: undefined };
  const { id, text, approval } = link;
  return { signoff: undefined, receipts: [{ id, text, approval }, ...(p.receipts || [])] };
}

export function receipt(text: string, approval: Approval) {
  return `${text}\n\nApproved by ${approval.name} on ${new Date(approval.approvedAt).toUTCString()} via BriefReady.\nThe name was supplied by the link holder. This is not an identity-verified signature.`;
}
