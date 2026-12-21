import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  CircleHelp,
  FileText,
  ListFilter,
} from 'lucide-react';
import { Project } from '@/lib/model';
import { currentDraft, report, statuses } from '@/lib/report';

const symbols = { Confirmed: CheckCircle2, Unclear: CircleHelp, Missing: CircleDashed };

export default function Report({
  p,
  inspect,
  exportText,
  questions,
  disabled,
}: {
  p: Project;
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
  const published = p.googleForm?.snapshot === JSON.stringify(draft);
  return (
    <div className="report-pane">
      <div className="report-summary">
        <h2>Project summary</h2>
        <p>
          {overview}
          {open.some((item) => item.label === 'Core features') && (
            <> Still to confirm: {open.map((item) => item.label.toLowerCase()).join(', ')}.</>
          )}
        </p>
      </div>
      <div className="form-callout">
        <svg aria-hidden="true" viewBox="0 0 32 40" width="30" height="38" fill="none">
          <path fill="#7348b8" d="M4 0h17l11 11v25a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Z" />
          <path fill="#baa1e5" d="M21 0v8a3 3 0 0 0 3 3h8Z" />
          <path
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            d="M8 16h.4m5 0H24M8 22h.4m5 0H24M8 28h.4m5 0H24"
          />
        </svg>
        <div>
          <h3>
            {published
              ? 'Google Form created'
              : count
                ? `${count} follow-up ${count === 1 ? 'question' : 'questions'}`
                : 'Client follow-up'}
          </h3>
          <p>
            {published
              ? 'Copy the client link or view responses in Google Forms.'
              : count
                ? 'Edit and preview the questions before creating your form.'
                : open.length
                  ? 'Add a question or restore the suggested questions.'
                  : 'All requirements are confirmed. You can still add a question.'}
          </p>
        </div>
        <button className="btn primary" disabled={disabled} onClick={questions} aria-haspopup="dialog">
          {published ? 'Open Google Form' : count ? 'Review Google Form' : 'Set up Google Form'}{' '}
          <ArrowRight />
        </button>
      </div>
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
              {f.conflict
                ? `Client: ${f.reply}`
                : f.decision
                  ? `Reviewed: ${f.decision}`
                  : f.quote
                    ? `“${f.quote}”`
                    : 'Not specified'}
            </span>
            <span className={`flag flag-${f.current}`}>
              <Icon size={14} />
              {f.current}
            </span>
            <ChevronRight size={16} />
          </button>
        );
      })}
      {!visible.length && <p className="muted py-6 text-center">No requirements with this status.</p>}
      <div className="report-foot">
        <span>Select a requirement to check its source or add an answer.</span>
        <button className="link" disabled={disabled} onClick={exportText}>
          <FileText size={15} /> Export text
        </button>
      </div>
    </div>
  );
}
