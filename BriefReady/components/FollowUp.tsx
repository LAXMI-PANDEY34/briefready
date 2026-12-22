import Script from 'next/script';
import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileCheck2,
  LoaderCircle,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { FormDraft, FormQuestion, Project } from '@/lib/model';
import { currentDraft, formError, saveDraft } from '@/lib/report';
import { appsScript, authorize, clientId, createForm, IncompleteForm } from '@/lib/google-forms';
import GoogleResponseImport from './GoogleResponseImport';
import QuestionActions from './QuestionActions';
import styles from './FollowUp.module.css';

const topCount = 5;

export default function FollowUp({
  p,
  update,
}: {
  p: Project;
  update: (patch: Partial<Project>) => void;
}) {
  const draft = currentDraft(p);
  const [stage, setStage] = useState<'edit' | 'approve' | 'created' | 'script'>('edit');
  const [importing, setImporting] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState<FormDraft>();
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [unfinished, setUnfinished] = useState('');
  const [copied, setCopied] = useState('');
  const [manual, setManual] = useState('');
  const body = useRef<HTMLDivElement>(null);
  const locked = useRef(false);
  const step = stage === 'approve' ? 1 : 2;
  const { questions } = draft;
  const visible = expanded ? questions : questions.slice(0, topCount);
  const error = draft.title.trim() ? formError(draft) : 'Give your question list a title.';
  const save = (next: FormDraft) => {
    update({ form: saveDraft(p, next) });
    setCopied('');
    setManual('');
  };
  const change = (i: number, q: Partial<FormQuestion>) =>
    save({ ...draft, questions: questions.map((v, j) => (j === i ? { ...v, ...q } : v)) });
  const reorder = (index: number, target: number) => {
    const next = [...questions];
    [next[index], next[target]] = [next[target], next[index]];
    if (target >= topCount) setExpanded(true);
    save({ ...draft, questions: next });
    requestAnimationFrame(() =>
      body.current?.querySelectorAll('.form-item')[target]?.scrollIntoView({ block: 'nearest' }),
    );
  };
  const move = (step: typeof stage) => {
    setStage(step);
    setMessage('');
    setCopied('');
    setManual('');
    body.current?.scrollTo(0, 0);
  };
  const copy = async (text: string, label: string) => {
    setCopied('');
    setManual('');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
    } catch {
      setManual(text);
    }
  };
  const add = () => {
    setExpanded(true);
    save({
      ...draft,
      questions: [
        ...questions,
        { id: crypto.randomUUID(), prompt: '', priority: 'Medium', required: true, choices: [] },
      ],
    });
    requestAnimationFrame(() =>
      body.current
        ?.querySelectorAll<HTMLTextAreaElement>('.form-prompt')
        [questions.length]?.focus(),
    );
  };
  async function confirm() {
    if (stage !== 'approve' || !preview || changed || locked.current || formError(preview)) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    setUnfinished('');
    try {
      const token = await authorize();
      const googleForm = await createForm(preview, token);
      update({ googleForm });
      move('created');
    } catch (e) {
      if (e instanceof IncompleteForm) setUnfinished(e.editUrl);
      setMessage(e instanceof Error ? e.message : 'Unable to create the form.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const changed = preview && JSON.stringify(preview) !== JSON.stringify(draft);
  const google = p.googleForm;
  const script = stage === 'script' && preview ? appsScript(preview) : '';
  if (importing && google)
    return (
      <GoogleResponseImport
        key={`${p.id}:${google.editUrl}:${google.snapshot}`}
        p={p}
        update={update}
        back={() => setImporting(false)}
      />
    );
  const importAction = clientId ? (
    <button className="link" onClick={() => setImporting(true)}>
      Import responses
    </button>
  ) : (
    <span className="muted">Direct import isn’t set up. Review responses in Google Forms.</span>
  );
  return (
    <div className="form-builder">
      {stage === 'approve' && clientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          onReady={() => setLoaded(true)}
          onError={() =>
            setMessage('Could not load Google sign-in. You can use Apps Script instead.')
          }
        />
      )}
      {stage !== 'edit' && (
        <ol className="form-steps" aria-label="Google Form progress">
          {['Questions', 'Preview', stage === 'created' ? 'Created' : 'Create'].map((label, i) => (
            <li
              key={label}
              className={i < step ? 'complete' : ''}
              aria-current={i === step ? 'step' : undefined}
            >
              <span>{i < step ? <Check size={14} /> : i + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      )}
      <div ref={body} className="form-body">
        {stage === 'edit' && (
          <>
            <p className="muted mb-4">
              Copy the full list as plain text, for WhatsApp or for email. Google Forms is optional.
              Nothing is sent automatically.
            </p>
            {google && (
              <div className="note mb-4">
                {google.snapshot === JSON.stringify(draft)
                  ? 'This Google Form has already been created.'
                  : 'Changes won’t update the previous Google Form.'}
                <div className={styles.formLinks}>
                  <button className="link" onClick={() => move('created')}>
                    View form links
                  </button>
                  {importAction}
                </div>
              </div>
            )}
            <label className="form-title">
              Question list title
              <input
                className="input"
                value={draft.title}
                maxLength={150}
                onChange={(e) => save({ ...draft, title: e.target.value })}
              />
            </label>
            {questions.length > topCount && (
              <div className={styles.listHeading}>
                <span>
                  {expanded
                    ? `All ${questions.length} questions`
                    : `Top ${topCount} of ${questions.length}`}
                </span>
                <button
                  className="link"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? `Show top ${topCount}` : `Show all ${questions.length}`}
                  {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
              </div>
            )}
            {visible.map((q, i) => (
              <div className="form-item" key={q.id}>
                <div className={styles.header}>
                  <strong>
                    {i + 1}. {q.source || 'Custom question'}
                  </strong>
                  <label className={styles.priority}>
                    Priority
                    <select
                      aria-label={`Priority for question ${i + 1}`}
                      value={q.priority ?? 'Medium'}
                      data-priority={q.priority ?? 'Medium'}
                      onChange={(e) =>
                        change(i, { priority: e.target.value as FormQuestion['priority'] })
                      }
                    >
                      <option>High</option>
                      <option>Medium</option>
                      <option>Low</option>
                    </select>
                  </label>
                  <button
                    className={`icon-btn ${styles.reorder}`}
                    aria-label={`Move question ${i + 1} up`}
                    title="Move up"
                    disabled={i === 0}
                    onClick={() => reorder(i, i - 1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    className={`icon-btn ${styles.reorder}`}
                    aria-label={`Move question ${i + 1} down`}
                    title="Move down"
                    disabled={i === questions.length - 1}
                    onClick={() => reorder(i, i + 1)}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    className="icon-btn"
                    aria-label={`Remove question ${i + 1}`}
                    onClick={() =>
                      save({ ...draft, questions: questions.filter((v) => v.id !== q.id) })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
                <textarea
                  rows={2}
                  className="input form-prompt"
                  aria-label={`Question ${i + 1}`}
                  placeholder="Ask your client a question"
                  maxLength={300}
                  value={q.prompt}
                  onChange={(e) => change(i, { prompt: e.target.value })}
                />
                <div className="item-controls">
                  <select
                    aria-label={`Answer type ${i + 1}`}
                    value={q.choices.length ? 'choice' : 'text'}
                    onChange={(e) =>
                      change(i, { choices: e.target.value === 'text' ? [] : ['', ''] })
                    }
                  >
                    <option value="text">Short answer</option>
                    <option value="choice">Multiple choice</option>
                  </select>
                  <label>
                    <input
                      type="checkbox"
                      checked={q.required}
                      onChange={(e) => change(i, { required: e.target.checked })}
                    />{' '}
                    Required
                  </label>
                </div>
                {q.choices.length > 0 && (
                  <div className="options">
                    {q.choices.map((value, j) => (
                      <div key={j} className="option">
                        <i />
                        <input
                          maxLength={120}
                          value={value}
                          aria-label={`Question ${i + 1} option ${j + 1}`}
                          placeholder={`Option ${j + 1}`}
                          onChange={(e) =>
                            change(i, {
                              choices: q.choices.map((v, k) => (k === j ? e.target.value : v)),
                            })
                          }
                        />
                        <button
                          aria-label={`Remove option ${j + 1} from question ${i + 1}`}
                          disabled={q.choices.length === 2}
                          onClick={() =>
                            change(i, { choices: q.choices.filter((_, k) => j !== k) })
                          }
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ))}
                    {q.choices.length < 12 && (
                      <button
                        className="link"
                        onClick={() => change(i, { choices: [...q.choices, ''] })}
                      >
                        <Plus size={14} />
                        Add option
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {visible.length < questions.length && (
              <button
                className="link w-full py-2"
                aria-expanded={false}
                onClick={() => setExpanded(true)}
              >
                <ChevronDown size={16} /> Show {questions.length - visible.length} more
              </button>
            )}
            {!questions.length && (
              <p className="note my-3">
                No questions selected. Add a custom question or restore the suggestions for
                unresolved decisions.
              </p>
            )}
            <div className="flex flex-wrap gap-3 justify-between mt-4">
              <button className="link" disabled={questions.length >= 50} onClick={add}>
                <Plus size={16} /> Add question
              </button>
              <button
                className="muted"
                onClick={() => {
                  update({ form: undefined });
                  setExpanded(false);
                  body.current?.scrollTo(0, 0);
                  setManual('');
                  setCopied('');
                }}
              >
                Reset to suggestions
              </button>
            </div>
          </>
        )}
        {stage === 'approve' && preview && (
          <>
            <p className="note mb-4">
              {clientId ? (
                <>
                  Confirm to let BriefReady create and publish this form in your Google Drive. We
                  send Google the title and questions below and save the links, question IDs and
                  approved draft in this browser. We only read responses if you separately authorize
                  an import.{' '}
                  {google &&
                    'Creating a new form replaces the saved links and import source here, not the form in Drive. '}
                  <a
                    href="/privacy#google-forms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Privacy Policy
                  </a>
                </>
              ) : (
                'Direct Google sign-in isn’t set up. Confirm these questions, then run the provided script in Google Apps Script to create your form.'
              )}
            </p>
            <div className="form-preview">
              <h3>{preview.title}</h3>
              {preview.questions.map((q, i) => (
                <div key={q.id}>
                  <b>
                    {i + 1}. {q.prompt} {q.required && <span aria-label="Required">*</span>}
                  </b>
                  {q.choices.length ? (
                    q.choices.map((c) => (
                      <p key={c} className="option">
                        <i />
                        {c}
                      </p>
                    ))
                  ) : (
                    <p className="muted mt-2">Short answer</p>
                  )}
                </div>
              ))}
            </div>
            {clientId && !busy && (
              <button className="link mt-3" onClick={() => move('script')} disabled={!!changed}>
                Confirm and use Apps Script instead
              </button>
            )}
          </>
        )}
        {stage === 'script' && (
          <>
            <h3>
              <FileCheck2 size={19} />
              Finish in Google Apps Script
            </h3>
            <ol className="list-decimal pl-5 my-4 space-y-2">
              <li>Copy the approved script and open Apps Script.</li>
              <li>
                Replace the default code, save, then click <b>Run</b> once. Approve Google’s
                permissions to create the form in your Drive.
              </li>
              <li>
                Find the edit and client links in the execution log. Check access before sharing.
                Review responses in Google Forms. Apps Script forms can’t be imported here.
              </li>
            </ol>
            <div className="script-actions flex flex-wrap gap-3 mb-4">
              <button className="btn primary" onClick={() => copy(script, 'script')}>
                <Copy /> {copied === 'script' ? 'Copied' : 'Copy script'}
              </button>
              <a className="btn" href="https://script.new" target="_blank" rel="noreferrer">
                Open Apps Script <ExternalLink />
              </a>
            </div>
            <details className="script-preview">
              <summary>View approved script</summary>
              <textarea
                className="input mt-2"
                aria-label="Approved Google Apps Script"
                readOnly
                rows={7}
                onFocus={(e) => e.target.select()}
                value={script}
              />
            </details>
          </>
        )}
        {stage === 'created' && google && (
          <>
            <h3>
              <Check size={18} />
              Google Form created
            </h3>
            <p className="muted my-3">
              Check who can respond in Google Forms, then copy this link for your client.
            </p>
            <input
              readOnly
              aria-label="Google Form client link"
              className="input"
              value={google.responseUrl}
              onFocus={(e) => e.target.select()}
            />
            <div className="flex flex-wrap gap-4 mt-4">
              <a href={google.responseUrl} className="link" target="_blank" rel="noreferrer">
                Open client form <ExternalLink size={15} />
              </a>
              <a href={google.editUrl} className="link" target="_blank" rel="noreferrer">
                Edit form and view responses <ExternalLink size={15} />
              </a>
              {importAction}
            </div>
          </>
        )}
        {manual && (
          <textarea
            className="input mt-3"
            readOnly
            rows={4}
            autoFocus
            aria-label="Copy manually"
            value={manual}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
      {stage === 'edit' && error && (
        <p className="form-warning" role="alert">
          {error}
        </p>
      )}
      {stage === 'approve' && changed && (
        <p role="alert" className="form-warning">
          The brief changed. Go back to review the updated questions.
        </p>
      )}
      {message && (
        <p role="alert" className="form-warning">
          {message}{' '}
          {unfinished && (
            <a className="link" href={unfinished} target="_blank" rel="noreferrer">
              Open draft
            </a>
          )}
        </p>
      )}
      <div className={stage === 'edit' ? styles.actions : 'form-buttons'}>
        {stage === 'edit' ? (
          <>
            <QuestionActions draft={draft} copied={copied} copy={copy} disabled={!!error} />
            <button
              className="btn"
              disabled={!!error}
              onClick={() => {
                setPreview(draft);
                move('approve');
              }}
            >
              Preview Google Form <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <button className="btn" disabled={busy} onClick={() => move('edit')}>
              <ArrowLeft />
              Edit questions
            </button>
            {stage === 'approve' &&
              (clientId ? (
                <button
                  className="btn primary"
                  disabled={!loaded || busy || !!changed}
                  onClick={confirm}
                >
                  {busy ? <LoaderCircle className="animate-spin" /> : <Check />}Confirm & create
                  Google Form
                </button>
              ) : (
                <button className="btn primary" disabled={!!changed} onClick={() => move('script')}>
                  <Check />
                  Confirm & prepare script
                </button>
              ))}
            {stage === 'created' && google && (
              <button className="btn primary" onClick={() => copy(google.responseUrl, 'url')}>
                <Copy />
                {copied === 'url' ? 'Copied' : 'Copy client link'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
