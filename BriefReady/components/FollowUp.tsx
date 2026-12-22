import Script from 'next/script';
import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  FileCheck2,
  LoaderCircle,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { FormDraft, FormQuestion, Project } from '@/lib/model';
import { currentDraft, formError, questionText, saveDraft } from '@/lib/report';
import { appsScript, authorize, clientId, createForm, IncompleteForm } from '@/lib/google-forms';

export default function FollowUp({
  p,
  update,
}: {
  p: Project;
  update: (patch: Partial<Project>) => void;
}) {
  const draft = currentDraft(p);
  const [stage, setStage] = useState<'edit' | 'approve' | 'created' | 'script'>(
    p.googleForm?.snapshot === JSON.stringify(draft) ? 'created' : 'edit',
  );
  const [preview, setPreview] = useState<FormDraft>();
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [unfinished, setUnfinished] = useState('');
  const [copied, setCopied] = useState('');
  const [manual, setManual] = useState('');
  const body = useRef<HTMLDivElement>(null);
  const locked = useRef(false);
  const step = stage === 'edit' ? 0 : stage === 'approve' ? 1 : 2;
  const { questions } = draft;
  const error = formError(draft);
  const save = (next: FormDraft) => {
    update({ form: saveDraft(p, next) });
    setCopied('');
    setManual('');
  };
  const change = (i: number, q: Partial<FormQuestion>) =>
    save({ ...draft, questions: questions.map((v, j) => (j === i ? { ...v, ...q } : v)) });
  const move = (step: typeof stage) => {
    setStage(step);
    setMessage('');
    setCopied('');
    setManual('');
    body.current?.scrollTo(0, 0);
  };
  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
    } catch {
      setManual(text);
    }
  };
  const add = () => {
    save({
      ...draft,
      questions: [...questions, { id: crypto.randomUUID(), prompt: '', required: true, choices: [] }],
    });
    requestAnimationFrame(() =>
      body.current?.querySelectorAll<HTMLTextAreaElement>('.form-prompt')[questions.length]?.focus(),
    );
  };
  async function confirm() {
    if (!preview || locked.current || formError(preview)) return;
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
  return (
    <div className="form-builder">
      {stage === 'approve' && clientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          onReady={() => setLoaded(true)}
          onError={() => setMessage('Could not load Google sign-in. You can use Apps Script instead.')}
        />
      )}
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
      <div ref={body} className="form-body">
        {stage === 'edit' && (
          <>
            <p className="muted mb-4">
              Edit the questions below, then preview your form. Nothing is sent to your client
              automatically.
            </p>
            {google && (
              <p className="note mb-4">
                {google.snapshot === JSON.stringify(draft)
                  ? 'This form has already been created.'
                  : 'Changes won’t update the previous Google Form.'}{' '}
                <button className="link" onClick={() => move('created')}>
                  View previous form
                </button>
              </p>
            )}
            <label className="form-title">
              Google Form title
              <input
                className="input"
                value={draft.title}
                maxLength={150}
                onChange={(e) => save({ ...draft, title: e.target.value })}
              />
            </label>
            {questions.map((q, i) => (
              <div className="form-item" key={q.id}>
                <div className="flex gap-2 items-center mb-2">
                  <strong>
                    {i + 1}. {q.source || 'Custom question'}
                  </strong>
                  <button
                    className="icon-btn ml-auto"
                    aria-label={`Remove question ${i + 1}`}
                    onClick={() => save({ ...draft, questions: questions.filter((v) => v.id !== q.id) })}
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
                    onChange={(e) => change(i, { choices: e.target.value === 'text' ? [] : ['', ''] })}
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
                          onClick={() => change(i, { choices: q.choices.filter((_, k) => j !== k) })}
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
            {!questions.length && (
              <p className="note my-3">
                No questions selected. Add a custom question or restore the suggestions for unresolved
                decisions.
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
                  Confirm to let BriefReady create and publish this form in your Google Drive. We send
                  Google the title and questions below and save the links in this browser. We don’t read
                  your responses.{' '}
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
                Replace the default code, save, then click <b>Run</b> once. Approve Google’s permissions
                to create the form in your Drive.
              </li>
              <li>Find the edit and client links in the execution log. Check access before sharing.</li>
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
              Check who can respond in Google Forms, then copy this link for your client. Review
              responses in Google Forms.
            </p>
            <input
              readOnly
              aria-label="Google Form client link"
              className="input"
              value={google.responseUrl}
              onFocus={(e) => e.target.select()}
            />
            <a href={google.editUrl} className="link mt-4" target="_blank" rel="noreferrer">
              Edit form and view responses <ExternalLink size={15} />
            </a>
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
      <div className="form-buttons">
        {stage === 'edit' ? (
          <>
            <button className="btn" disabled={!!error} onClick={() => copy(questionText(draft), 'text')}>
              <Copy />
              {copied === 'text' ? 'Copied' : 'Copy questions'}
            </button>
            <button
              className="btn primary"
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
                  {busy ? <LoaderCircle className="animate-spin" /> : <Check />}Confirm & create Google
                  Form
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
