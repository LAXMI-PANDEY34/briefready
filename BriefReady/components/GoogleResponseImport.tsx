import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, ExternalLink, LoaderCircle } from 'lucide-react';
import type { Project } from '@/lib/model';
import { authorize, clientId, loadResponses } from '@/lib/google-forms';
import { notePatch, publishedQuestions } from '@/lib/google-responses';
import styles from './FollowUp.module.css';

type Props = {
  p: Project;
  update: (patch: Pick<Project, 'notes'>) => void;
  back: () => void;
};

export default function GoogleResponseImport({ p, update, back }: Props) {
  const form = publishedQuestions(p.googleForm);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof loadResponses>>>();
  const [choice, setChoice] = useState('');
  const [checked, setChecked] = useState<string[]>([]);
  const [saved, setSaved] = useState(0);
  const pending = useRef<AbortController | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    return () => pending.current?.abort();
  }, []);

  async function load() {
    if (!form || !clientId || !loaded || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setPreview(undefined);
    try {
      const token = await authorize();
      if (controller.signal.aborted) return;
      const result = await loadResponses(p, token, controller.signal);
      if (!controller.signal.aborted) setPreview(result);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'Unable to load responses. Try again.');
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const submission = choice ? preview?.submissions[Number(choice)] : undefined;
  const selected = submission?.notes.filter((n) => checked.includes(n.label)) ?? [];
  function save() {
    const patch = notePatch(p, selected);
    if (!patch) {
      setError('The findings or notes changed. Go back and load responses again.');
      setPreview(undefined);
      setChoice('');
      setChecked([]);
      return;
    }
    update(patch);
    setSaved(selected.length);
    setPreview(undefined);
    setChoice('');
    setChecked([]);
    body.current?.scrollTo(0, 0);
  }

  return (
    <div className="form-builder">
      {clientId && form && (
        <Script
          src="https://accounts.google.com/gsi/client"
          onReady={() => setLoaded(true)}
          onError={() =>
            setError('Google sign-in could not load. Review responses in Google Forms instead.')
          }
        />
      )}
      <div className={`form-body ${styles.responses}`} ref={body}>
        <h3 ref={heading} tabIndex={-1}>
          Import Google Forms responses
        </h3>
        {!form || !clientId ? (
          <p role="alert">
            Direct import is unavailable. Review responses in Google Forms instead.
          </p>
        ) : saved ? (
          <p role="status" className="note">
            Imported {saved} private review {saved === 1 ? 'note' : 'notes'}. Open Review findings
            to edit or confirm decisions. Readiness hasn’t changed.
          </p>
        ) : (
          <>
            <a className="underline" href={p.googleForm?.editUrl} target="_blank" rel="noreferrer">
              {form.title} <ExternalLink className="inline" size={15} />
            </a>
            {!preview && (
              <p className="note">
                Authorize BriefReady to read this form’s responses directly from Google using the
                same Drive access as creation. Only answers you choose to import are saved as
                private review notes in this project. Nothing is confirmed or shared, and readiness
                won’t change.{' '}
                <a
                  href="/privacy#google-forms"
                  className="underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  Privacy Policy
                </a>
              </p>
            )}
            {busy && <p role="status">Waiting for Google sign-in and responses…</p>}
            {error && (
              <p role="alert" className="form-warning">
                {error}
              </p>
            )}
            {preview && (
              <>
                <p role="status">
                  {preview.submissions.length
                    ? `${preview.submissions.length} responses available for review.`
                    : preview.skipped
                      ? 'No answers available to import.'
                      : 'No responses yet.'}
                  {preview.skipped > 0 && ` Skipped ${preview.skipped} without usable answers.`}
                  {preview.more && ' More responses are available in Google Forms.'}
                </p>
                <p className="muted">
                  {preview.matched} of {form.questions.length} published questions match open
                  findings. Custom, changed or ambiguous questions and answers over 400 characters
                  are skipped.
                  {!form.ids &&
                    ' This older form uses wording instead of saved IDs. Check each match carefully.'}
                </p>
                {!!preview.submissions.length && (
                  <label className="form-title">
                    Response · submitted in your local time
                    <select
                      className="input"
                      value={choice}
                      onChange={(e) => {
                        setChoice(e.target.value);
                        setChecked([]);
                      }}
                    >
                      <option value="">Choose a response</option>
                      {preview.submissions.map((s, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {new Date(s.submitted).toLocaleString()} · {s.notes.length}{' '}
                          {s.notes.length === 1 ? 'answer' : 'answers'}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {submission && (
                  <fieldset className={styles.answers}>
                    <legend>
                      Choose answers to save as private notes. Readiness won’t change.
                    </legend>
                    {submission.notes.map(({ label, prompt, value, previous }) => (
                      <label key={label}>
                        <input
                          type="checkbox"
                          checked={checked.includes(label)}
                          disabled={previous === value}
                          onChange={(e) =>
                            setChecked(
                              e.target.checked
                                ? [...checked, label]
                                : checked.filter((name) => name !== label),
                            )
                          }
                        />
                        <span>
                          <strong>{label}</strong>
                          <span className="block muted">{prompt}</span>
                          <bdi className="block mt-1">{value}</bdi>
                          {previous === value ? (
                            <span className="block muted">Already saved</span>
                          ) : previous ? (
                            <span className={styles.replace}>
                              Replaces your current note: <bdi>{previous}</bdi>
                            </span>
                          ) : null}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )}
              </>
            )}
          </>
        )}
      </div>
      <div className="form-buttons">
        <button className="btn" onClick={back}>
          <ArrowLeft /> {saved ? 'Done' : 'Cancel'}
        </button>
        {!!form &&
          clientId &&
          !saved &&
          (preview?.submissions.length ? (
            <button className="btn primary" disabled={!selected.length} onClick={save}>
              <Download /> Import selected notes ({selected.length})
            </button>
          ) : (
            <button className="btn primary" disabled={!loaded || busy} onClick={load}>
              {busy && <LoaderCircle className="animate-spin" />}
              Authorize & load responses
            </button>
          ))}
      </div>
    </div>
  );
}
