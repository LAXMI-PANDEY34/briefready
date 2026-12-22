import { useState } from 'react';
import {
  ClipboardList,
  Copy,
  Pencil,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  CircleHelp,
  FileText,
  ListFilter,
  GitCompare,
  FileCheck2,
} from 'lucide-react';
import { signoffStatus } from '@/lib/signoff';
import { Project } from '@/lib/model';
import { currentDraft, formError, questionText, report, statuses } from '@/lib/report';
import Deliverables from './Deliverables';

const symbols = { Confirmed: CheckCircle2, Unclear: CircleHelp, Missing: CircleDashed };

export default function Report({
  p,
  inspect,
  exportText,
  questions,
  edit,
  update,
  copy,
  disabled,
  compare,
  signoff,
}: {
  compare: () => void;
  signoff: () => void;
  p: Project;
  edit: () => void;
  update: (patch: Partial<Project>) => void;
  copy: (text: string) => void;
  inspect: (label: string) => void;
  exportText: () => void;
  questions: () => void;
  disabled: boolean;
}) {
  const [filter, setFilter] = useState('All statuses');
  const { overview, items, open } = report(p);
  const visible = items.filter((item) => filter === 'All statuses' || item.current === filter);
  const draft = currentDraft(p);
  const count = draft.questions.length;
  const [all, setAll] = useState(false);
  const shown = draft.questions.slice(0, all ? count : 5);
  return (
    <div className="report-pane">
      <div className="report-summary">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Project summary</h2>
          <button className="link" disabled={disabled} onClick={edit}>
            <Pencil size={15} />
            Edit brief
          </button>
        </div>
        <p className="whitespace-pre-line">{overview}</p>
        <div className="summary-line">
          {p.summary && <span>Edited summary · </span>}
          {open.length ? `${open.length} decisions to confirm` : 'All listed decisions reviewed'} ·
          Check the evidence below
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4">
          <button className="link" onClick={compare} disabled={disabled} aria-haspopup="dialog">
            <GitCompare size={16} /> Compare scope
          </button>
          <button
            className="link"
            onClick={signoff}
            disabled={disabled && !p.signoff}
            aria-haspopup="dialog"
          >
            <FileCheck2 size={16} /> {signoffStatus(p)}
          </button>
        </div>
      </div>
      <Deliverables p={p} update={update} copy={copy} disabled={disabled} />
      <section className="client-prompts">
        <div className="flex items-center flex-wrap gap-2">
          <ClipboardList size={18} />
          <h3>Client questions ({count})</h3>
          <button className="link ml-auto" disabled={disabled} onClick={questions}>
            Edit questions
          </button>
        </div>
        {count ? (
          <>
            <p className="muted text-xs mt-2">
              Ask high-priority questions first to settle scope, timing and cost before quoting.
            </p>
            <ol>
              {shown.map((q, i) => (
                <li key={q.id}>
                  <span>{i + 1}.</span>
                  <span>{q.prompt || 'Enter a question'}</span>
                  <small className={q.priority}>{q.priority || 'Medium'}</small>
                </li>
              ))}
            </ol>
            <div className="flex gap-2 flex-wrap justify-between items-center">
              {count > 5 && (
                <button className="link" onClick={() => setAll(!all)}>
                  {all ? 'Show top 5' : `Show all ${count}`}
                </button>
              )}
              <button
                className="btn"
                onClick={() => copy(questionText({ ...draft, questions: shown }))}
                disabled={disabled || !!formError({ ...draft, questions: shown })}
              >
                <Copy size={16} />
                Copy questions{shown.length < count ? ' (top 5)' : ''}
              </button>
            </div>
          </>
        ) : (
          <p className="muted mt-2">
            {open.length
              ? 'Add questions or reset to suggestions.'
              : 'No open decisions. Add a follow-up if needed.'}
          </p>
        )}
      </section>
      <div className="report-head">
        <h2>
          Requirements <span>{visible.length}</span>
        </h2>
        <label className="status-select">
          <ListFilter size={15} />
          {filter}
          <ChevronDown size={14} />
          <select
            aria-label="Filter requirements"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {['All statuses', ...statuses].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {visible.map((f) => {
        const Icon = symbols[f.current];
        return (
          <button
            className="report-row"
            key={f.label}
            onClick={() => inspect(f.label)}
            aria-haspopup="dialog"
          >
            <b>{f.label}</b>
            <span className="evidence">
              {f.reply && !f.resolved
                ? `${f.conflict ? 'Conflict' : 'Awaiting confirmation'}: ${f.reply}`
                : f.decision
                  ? `Manually confirmed: ${f.decision}`
                  : f.quote
                    ? `“${f.quote}”`
                    : 'To be confirmed'}
            </span>
            <span className={`flag flag-${f.current}`}>
              <Icon size={14} />
              {f.current}
            </span>
            <ChevronRight size={16} />
          </button>
        );
      })}
      {!visible.length && (
        <p className="muted py-6 text-center">No requirements with this status.</p>
      )}
      <div className="report-foot">
        <span>Select a requirement to check its source or add an answer.</span>
        <button className="link" disabled={disabled} onClick={exportText}>
          <FileText size={15} /> Export text
        </button>
      </div>
    </div>
  );
}
