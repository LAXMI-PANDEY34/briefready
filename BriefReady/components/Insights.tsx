import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Send,
  UsersRound,
} from 'lucide-react';
import {
  acceptDecision,
  needsClarification,
  Project,
  projectScope,
  reopenDecision,
  resetDecision,
  resolve,
  riskList,
  Status,
} from '@/lib/model';
import { alignmentFields } from '@/lib/report';
import { Question } from './Common';

type Props = { p: Project; update: (patch: Partial<Project>) => void };
export function Findings({
  p,
  update,
  filter,
  initialFocus,
}: { filter?: Status; initialFocus?: string } & Props) {
  const [active, setActive] = useState(filter);
  const [focus, setFocus] = useState(initialFocus || '');
  const a = p.analysis!;
  const items = resolve(p),
    selected = items.find((f) => f.label === focus);
  const note = p.notes?.[focus] ?? selected?.decision ?? '';
  const statuses = ['Confirmed', 'Unclear', 'Missing'] as const;
  return (
    <div className="findings">
      <div className="note mb-4">
        {selected && selected.start >= 0 ? (
          <>
            {a.text.slice(0, selected.start)}
            <mark>{selected.quote}</mark>
            {a.text.slice(selected.start + selected.quote.length)}
          </>
        ) : (
          a.text
        )}
      </div>
      <div className="flex gap-2 flex-wrap mb-4">
        <button
          className="chip"
          aria-pressed={!active}
          onClick={() => {
            setFocus('');
            setActive(undefined);
          }}
        >
          All
        </button>
        {statuses.map((s) => (
          <button
            key={s}
            className="chip"
            aria-pressed={active === s}
            onClick={() => {
              setFocus('');
              setActive(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {items
        .filter((f) =>
          initialFocus && active === undefined && focus === initialFocus
            ? f.label === initialFocus
            : !active || f.current === active || f.label === focus,
        )
        .map((f) => (
          <div className="finding" key={f.label}>
            <button
              className="flex items-center gap-3 w-full text-left"
              onClick={() => setFocus(focus === f.label ? '' : f.label)}
              aria-expanded={focus === f.label}
            >
              <i className={`dot ${f.current}`} />
              <span className="flex-1">
                <b>{f.label}</b>
                <small className="block muted">
                  {f.reply && !f.resolved
                    ? `Client: ${f.reply} · Review in Alignment`
                    : f.decision || f.quote || 'To be confirmed'}
                </small>
              </span>
              <ChevronDown size={16} />
            </button>
            {focus === f.label && (
              <div className="pt-3">
                <p className="muted text-sm">
                  Original: {f.status}
                  {f.quote ? ` · “${f.quote}”` : ' · Not in the original message'}
                </p>
                <p className="text-sm mt-1" role="status">
                  <b>{f.current}</b>
                  {f.decision && ` · Accepted decision: ${f.decision}`}
                  {p.reopen?.includes(f.label) && ' · Reopened'}
                </p>
                <p className="note my-3">
                  <b>Why {f.current.toLowerCase()}? </b>
                  {f.conflict
                    ? 'The client reply differs from your decision or expectation. Resolve the mismatch in Alignment.'
                    : f.resolved && f.decision
                      ? 'You explicitly confirmed this value. The original evidence is unchanged.'
                      : f.reply
                        ? 'A reply is waiting for review in Alignment. It is not an accepted decision.'
                        : p.reopen?.includes(f.label)
                          ? 'You reopened this decision. Confirm a specific value to settle it.'
                          : f.current === 'Missing'
                            ? 'No supporting wording was found. Ask the client rather than assuming an answer.'
                            : f.reason ||
                              (f.resolved
                                ? 'The highlighted text states the requirement directly. Check that it matches the client’s intent.'
                                : 'The wording does not establish a definite commitment. Check for estimates, exclusions or conflicting details.')}
                </p>
                <Question
                  item={f}
                  caption="Review note"
                  value={note}
                  change={(v) => update({ notes: { ...p.notes, [f.label]: v } })}
                />
                <small className="muted">
                  {note.trim() && needsClarification(f, note)
                    ? 'This note is still uncertain. Enter a specific answer to confirm.'
                    : 'Notes are saved privately. Editing a note won’t change readiness until you confirm.'}
                </small>
                <div className="flex items-center flex-wrap gap-3 mt-3">
                  <button
                    className="btn primary"
                    disabled={needsClarification(f, note) || note.trim() === f.decision}
                    onClick={() => update(acceptDecision(p, f.label, note.trim()))}
                  >
                    <Check /> Confirm decision
                  </button>
                  {(f.resolved || f.decision) && (
                    <button className="btn" onClick={() => update(reopenDecision(p, f.label))}>
                      Reopen
                    </button>
                  )}
                  {(f.decision || p.reopen?.includes(f.label) || p.notes?.[f.label] != null) && (
                    <button className="link" onClick={() => update(resetDecision(p, f.label))}>
                      Reset to original
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      <p className="muted text-xs mt-4">
        {a.engine} · {items.length} findings · Reviewed answers update readiness
      </p>
    </div>
  );
}
export function Alignment({ p, update, share }: { share: () => void } & Props) {
  const { packages } = projectScope(p);
  const levels = packages.map((item) => item.name);
  const client = p.client;
  const questions = alignmentFields(p).map((f) => {
    const reply = f.reply || '';
    const valid = !needsClarification(f, reply);
    const accepted = valid && !!f.decision && !f.conflict;
    const hasExpectation = !needsClarification(f, f.expectation);
    const differs = hasExpectation && reply.toLowerCase() !== f.expectation?.toLowerCase();
    let comparison = 'Matches expectation';
    if (!valid) comparison = 'Needs clarification';
    else if (accepted) comparison = differs ? 'Accepted · differs from expectation' : 'Accepted';
    else if (f.decision) comparison = 'Differs from accepted decision';
    else if (!hasExpectation) comparison = 'No clear expectation';
    else if (differs) comparison = 'Differs from expectation';
    return { ...f, reply, valid, accepted, comparison };
  });
  const acceptedCount = questions.filter((q) => q.accepted).length;
  const scopeDiffers = !!client && client.tier !== p.tier;
  const differences = questions.filter((q) => q.conflict).length + Number(scopeDiffers);
  return (
    <div className="pane">
      <h2>Expectation check</h2>
      <p className="muted mt-1 mb-5">
        Your expectations are private and don’t change readiness. Clients answer independently.
        Accept a client answer to make it a decision, or confirm your own in Review findings.{' '}
        {p.share
          ? 'You’re comparing the questions from the shared snapshot. Manage shared links to start a new review.'
          : 'Share sends your proposed packages and the questions below. Standalone questions stay in the follow-up draft.'}
      </p>
      <div className="note flex flex-wrap gap-3 items-center">
        <UsersRound size={20} className="shrink-0" />
        <span role="status">
          {client ? (
            <>
              {differences} open {differences === 1 ? 'difference' : 'differences'}
              {questions.length > 0 &&
                ` · ${acceptedCount} of ${questions.length} answers accepted`}
            </>
          ) : (
            'No client responses yet'
          )}
        </span>
        <button
          className="link ml-auto"
          onClick={share}
          disabled={p.draft.trim() !== p.analysis?.text}
        >
          <Send size={15} /> {p.share ? 'Review link' : 'Share'}
        </button>
      </div>
      <h3 className="mt-6 mb-3">Your proposed scope</h3>
      <div className="flex gap-2 flex-wrap">
        {levels.map((l, i) => (
          <button
            key={l}
            className="chip"
            aria-pressed={p.tier === i}
            onClick={() => update({ tier: i })}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="mt-3 muted text-sm">{packages[p.tier].features.join(' · ')}</p>
      {client && (
        <Comparison
          value={levels[client.tier]}
          warning={scopeDiffers}
          status={scopeDiffers ? 'Different scope' : 'Matched'}
          accept={scopeDiffers ? () => update({ tier: client.tier }) : undefined}
          action="Use client scope"
        />
      )}
      {questions.map((f) => (
        <div key={f.label} className="decision">
          <Question
            item={f}
            caption="Your private expectation"
            value={p.expectations?.[f.label] ?? ''}
            change={(v) => update({ expectations: { ...p.expectations, [f.label]: v } })}
          />
          <p className="muted text-sm" role="status">
            Accepted decision: {f.decision || 'None yet'}
          </p>
          {client && (
            <Comparison
              value={f.reply || 'No answer'}
              warning={!f.valid || f.conflict}
              status={f.comparison}
              accept={
                f.valid && !f.accepted
                  ? () => update(acceptDecision(p, f.label, f.reply))
                  : undefined
              }
            />
          )}
        </div>
      ))}
      {!questions.length && (
        <p className="note mt-4">
          No open requirement questions selected. The client can still review your scope options.
        </p>
      )}
    </div>
  );
}
function Comparison({
  value,
  warning,
  status,
  accept,
  action = 'Accept client answer',
}: {
  value: string;
  warning: boolean;
  status: string;
  accept?: () => void;
  action?: string;
}) {
  const Icon = warning ? AlertTriangle : CheckCircle2;
  return (
    <div className={'comparison flex-wrap ' + (warning ? 'warn' : '')}>
      <div className="flex items-center min-w-0 gap-2">
        <Icon size={16} className="shrink-0" />
        <div className="min-w-0">
          <b>Client: {value}</b>
          <p>{status}</p>
        </div>
      </div>
      {accept && (
        <button onClick={accept} className="link">
          <Check size={15} /> {action}
        </button>
      )}
    </div>
  );
}
export function Premortem({ p, review }: { p: Project; review: () => void }) {
  const risks = riskList(p);
  const selected = projectScope(p).packages[p.tier];
  return (
    <div className="pane">
      <h2>Project pre-mortem</h2>
      <p className="muted mt-1 mb-5">
        {risks.length
          ? `${risks.length} potential ${risks.length === 1 ? 'risk' : 'risks'} to review before quoting ${selected.name}.`
          : `No outstanding risks detected for ${selected.name}. Confirm the scope with your client.`}
      </p>
      {risks.map((r) => (
        <div key={r.title} className="risk">
          <div className="flex gap-3 items-center justify-between">
            <h3>{r.title}</h3>
            <span className={r.level}>{r.level} risk</span>
          </div>
          <p className="muted my-2">{r.description}</p>
          <p className="text-sm">
            <b>Prevent it:</b> {r.action}
          </p>
        </div>
      ))}
      <button className="link mt-4" onClick={review}>
        Review expectations <ArrowRight size={16} />
      </button>
    </div>
  );
}
