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
import { Project, projectScope, riskList, resolve, Status } from '@/lib/model';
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
                  {f.conflict
                    ? `Client: ${f.reply} · Review in Alignment`
                    : f.decision || f.quote || 'To be confirmed'}
                </small>
              </span>
              <ChevronDown size={16} />
            </button>
            {focus === f.label && (
              <div className="pt-3">
                <p className="muted">
                  {f.status}
                  {f.quote ? ` · “${f.quote}”` : ' · Not in the original message'}
                </p>
                <Question
                  item={f}
                  value={p.answers[f.label] || ''}
                  change={(v) => update({ answers: { ...p.answers, [f.label]: v } })}
                />
                <small className="muted">
                  Your review notes are saved automatically. Clear the field to reset.
                </small>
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
  const questions = resolve(p).filter((f) => f.status !== 'Confirmed');
  const client = p.client;
  const mismatch = (label: string) =>
    p.answers[label]?.trim().toLowerCase() !== client?.answers[label]?.trim().toLowerCase();
  const count = client
    ? questions.filter((q) => mismatch(q.label)).length + Number(p.tier !== client.tier)
    : 0;
  return (
    <div className="pane">
      <h2>Expectation check</h2>
      <p className="muted mt-1 mb-5">
        {client
          ? 'Compare both sets of answers before committing to the scope.'
          : 'Set your expectations privately. Clients answer the same questions without seeing your choices.'}
      </p>
      <div className="note flex gap-3 items-center">
        <UsersRound size={20} className="shrink-0" />
        {client
          ? `${count} ${count === 1 ? 'difference' : 'differences'} across ${questions.length + 1} decisions`
          : 'No client responses yet'}
        <button className="link ml-auto" onClick={share} disabled={p.draft.trim() !== p.analysis?.text}>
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
          different={client.tier !== p.tier}
          accept={() => update({ tier: client.tier })}
        />
      )}
      {questions.map((f) => (
        <div key={f.label} className="decision">
          <Question
            item={f}
            value={p.answers[f.label] || ''}
            change={(v) => update({ answers: { ...p.answers, [f.label]: v } })}
          />
          {client && (
            <Comparison
              value={client.answers[f.label]}
              different={mismatch(f.label)}
              accept={() => update({ answers: { ...p.answers, [f.label]: client.answers[f.label] } })}
            />
          )}
        </div>
      ))}
      {!questions.length && (
        <p className="note mt-4">
          All extracted fields are confirmed. The client can still review your scope options.
        </p>
      )}
    </div>
  );
}
function Comparison({
  value,
  different,
  accept,
}: {
  value: string;
  different: boolean;
  accept: () => void;
}) {
  return (
    <div className={'comparison ' + (different ? 'warn' : '')}>
      <span>
        {different ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}Client: {value}
      </span>
      {different ? (
        <button onClick={accept} className="link">
          <Check size={15} /> Use answer
        </button>
      ) : (
        'Matched'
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
