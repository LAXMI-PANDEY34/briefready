import { useState } from 'react';
import { Copy, GitCompare, Plus } from 'lucide-react';
import type { Analysis, Project } from '@/lib/model';
import { asMessage, changeNote, compareScope, followUpVersion } from '@/lib/changes';

export default function CompareScope({
  projects,
  save,
  copy,
}: {
  projects: Project[];
  save: (versions: Project[]) => void;
  copy: (text: string) => void;
}) {
  const [p, ...others] = projects;
  const versions = others.filter((item) => item.analysis);
  const [baseline, select] = useState('');
  const [input, edit] = useState('');
  const [result, setResult] = useState<Analysis>();
  const [busy, loading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, fail] = useState('');
  const prior = versions.find((v) => v.id === baseline);
  const differences = prior
    ? compareScope(prior, p)
    : result
      ? compareScope(p, asMessage(result), true)
      : null;
  async function analyze() {
    loading(true);
    fail('');
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: input.trim() }),
      });
      if (!res.ok) throw new Error();
      setResult(await res.json());
    } catch {
      fail('Could not check this message. Please retry in a minute.');
    } finally {
      loading(false);
    }
  }
  function create() {
    if (!result) return;
    try {
      save(followUpVersion(p, result, crypto.randomUUID()));
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not create version.');
    }
  }
  return (
    <div className="space-y-4">
      <p className="muted">
        Check for extra work, changed terms or exclusions before agreeing to a new deadline or
        price.
      </p>
      {versions.length > 0 && (
        <label className="block font-medium">
          Compare {p.name} with
          <select
            className="input mt-2"
            disabled={busy}
            value={baseline}
            onChange={(e) => {
              select(e.target.value);
              setCopied(false);
              fail('');
            }}
          >
            <option value="">New client message</option>
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id === p.previousId ? 'Previous version · ' : ''}
                {v.name} · {v.id.slice(0, 6)}
              </option>
            ))}
          </select>
        </label>
      )}
      {!prior ? (
        <>
          <label className="block font-medium">
            Client follow-up
            <textarea
              disabled={busy}
              className="input mt-2"
              rows={4}
              maxLength={3000}
              value={input}
              placeholder="Can we add online booking and make it 8 pages?"
              onChange={(e) => {
                edit(e.target.value);
                setResult(undefined);
                setCopied(false);
                fail('');
              }}
            />
          </label>
          <p className="text-sm muted">
            Remove sensitive details. Only this message goes to the analysis server.
          </p>
          <button
            className="btn primary"
            disabled={busy || input.trim().length < 3 || !!result}
            onClick={analyze}
          >
            <GitCompare />
            {busy ? 'Checking…' : 'Check changes'}
          </button>
        </>
      ) : (
        <p className="text-sm muted">
          Comparing saved findings and deliverables. A detail not restated in the current version is
          not necessarily cancelled.
        </p>
      )}
      {differences && (
        <>
          <p role="status">
            <b>
              {differences.length
                ? `${differences.length} potential ${differences.length === 1 ? 'difference' : 'differences'}`
                : 'No differences detected'}
            </b>{' '}
            · Check the wording too. Analysis can miss changes.
          </p>
          {differences.map(({ type, label, before, after }, i) => (
            <div key={i} className="note">
              <div className="flex gap-2 justify-between flex-wrap">
                <b>{label}</b>
                <strong
                  className={type === 'Additional work' ? 'text-amber-900' : 'text-emerald-900'}
                >
                  {type}
                </strong>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                <div className="muted">
                  <small className="block font-medium">{prior ? 'Earlier' : 'Current'}</small>
                  {before || 'Not specified'}
                </div>
                <div>
                  <small className="block font-medium">{prior ? 'Current' : 'Proposed'}</small>
                  {after || 'Not restated'}
                </div>
              </div>
            </div>
          ))}
          {!!differences.length && (
            <>
              {!prior && (
                <p className="text-sm muted">
                  A new version keeps the original in Projects. Changed findings stay open; the
                  summary is regenerated. Check any manual tasks against the new request.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {!prior && (
                  <button className="btn primary" onClick={create}>
                    <Plus />
                    Create new version
                  </button>
                )}
                <button
                  className="btn"
                  onClick={async () => {
                    const note = changeNote(differences);
                    try {
                      await navigator.clipboard.writeText(note);
                      setCopied(true);
                    } catch {
                      copy(note);
                    }
                  }}
                >
                  <Copy />
                  {copied ? 'Change note copied' : 'Copy change note'}
                </button>
              </div>
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
