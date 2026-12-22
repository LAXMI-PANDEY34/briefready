import { useState } from 'react';
import { Copy, FileDown, Plus, Trash2, Undo2 } from 'lucide-react';
import {
  acceptDecision,
  needsClarification,
  reopenDecision,
  type Answers,
  type Finding,
  type Project,
} from '@/lib/model';
import { clientBrief, internalReport } from '@/lib/brief';
import { report } from '@/lib/report';

export function BriefEditor({ p, save }: { p: Project; save: (patch: Partial<Project>) => void }) {
  const [summary, setSummary] = useState(report(p).overview);
  const [title, setTitle] = useState(p.name);
  const [omitted, setOmitted] = useState(p.omitted || []);
  const [additions, setAdditions] = useState(p.additions || []);
  const [label, setLabel] = useState('');
  const [values, setValues] = useState<Answers>({});
  const { items } = report({ ...p, omitted: [], additions });
  const duplicate =
    label.trim() in Object.prototype ||
    items.some((item) => item.label.toLowerCase() === label.trim().toLowerCase());
  const invalid = items.some(
    (f) =>
      !omitted.includes(f.label) &&
      values[f.label]?.trim() &&
      needsClarification(f, values[f.label]),
  );
  function addField() {
    const key = label.trim();
    if (!key || duplicate) return;
    const field: Finding = {
      label: key,
      quote: '',
      start: -1,
      status: 'Missing',
      question: `Could you clarify ${key}?`,
      choices: [],
    };
    setAdditions([...additions, field]);
    setLabel('');
  }
  function submit() {
    const next = { ...p, omitted, additions };
    for (const [key, v] of Object.entries(values)) {
      if (!omitted.includes(key))
        Object.assign(next, v.trim() ? acceptDecision(next, key, v) : reopenDecision(next, key));
    }
    const updated = title.trim() !== p.name;
    save({
      ...(updated && { name: title.trim(), autoName: false }),
      summary:
        !summary.trim() || summary.trim() === report(p).generated ? undefined : summary.trim(),
      omitted,
      additions,
      answers: next.answers,
      notes: next.notes,
      reopen: next.reopen,
    });
  }
  return (
    <div className="brief-editor">
      <label>
        Project name
        <input
          className="input"
          value={title}
          maxLength={70}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Project summary
        <textarea
          className="input"
          rows={3}
          value={summary}
          maxLength={1200}
          onChange={(e) => setSummary(e.target.value)}
        />
      </label>
      <button className="link" onClick={() => setSummary('')}>
        <Undo2 size={15} /> Use automatic summary
      </button>
      <p className="note my-4">
        Only enter details agreed with the client. Saving confirms your edits. Leave unresolved
        fields blank. The original message and quotes stay intact.
      </p>
      {items.map((f) => {
        const removed = omitted.includes(f.label);
        const value =
          values[f.label] ?? (f.resolved ? f.decision || f.excerpts?.join(' … ') || f.quote : '');
        return (
          <div key={f.label} className="editor-field">
            <label>
              {f.label}
              {!removed && (
                <>
                  {f.quote && <small>Source: “{f.quote}”</small>}
                  <input
                    className="input"
                    aria-label={f.label}
                    placeholder="To be confirmed"
                    maxLength={400}
                    value={value}
                    onChange={(e) => setValues({ ...values, [f.label]: e.target.value })}
                  />
                  {!!values[f.label]?.trim() && needsClarification(f, value) && (
                    <small className="text-red-800">Leave blank if unsure.</small>
                  )}
                </>
              )}
            </label>
            <button
              className="icon-btn"
              aria-label={`${removed ? 'Restore' : 'Remove'} ${f.label}`}
              onClick={() =>
                setOmitted(
                  removed ? omitted.filter((label) => label !== f.label) : [...omitted, f.label],
                )
              }
            >
              {removed ? <Undo2 /> : <Trash2 />}
            </button>
          </div>
        );
      })}
      <div className="flex gap-2 items-end mt-4">
        <label className="flex-1">
          New requirement
          <input
            className="input"
            placeholder="e.g. Target audience"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={45}
          />
        </label>
        <button
          className="btn"
          disabled={!label.trim() || duplicate || items.length >= 50}
          onClick={addField}
        >
          <Plus />
          Add field
        </button>
      </div>
      {duplicate && <p role="alert">Choose a different field name.</p>}
      <div className="editor-save">
        {label.trim() && <small>Add the new field or clear its name before saving.</small>}
        <button
          className="btn primary"
          onClick={submit}
          disabled={invalid || !title.trim() || !!label.trim() || omitted.length === items.length}
        >
          Save brief
        </button>
      </div>
    </div>
  );
}

export function ExportBrief({ p, copy }: { p: Project; copy: (text: string) => void }) {
  const [internal, setInternal] = useState(false);
  const [client, setClient] = useState(() => clientBrief(p));
  const [full, setFull] = useState(() => internalReport(p));
  const text = internal ? full : client;
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${p.name.replace(/[^\p{L}\p{N} -]/gu, '')}-${internal ? 'internal' : 'brief'}.md`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <div className="flex gap-2 mb-3">
        <button className="chip" aria-pressed={!internal} onClick={() => setInternal(false)}>
          Client brief
        </button>
        <button className="chip" aria-pressed={internal} onClick={() => setInternal(true)}>
          Internal report
        </button>
      </div>
      <p className="note mb-3">
        {internal
          ? 'Private: includes original message, scope proposals, feedback and risks. Do not forward.'
          : 'No original chat, private notes or proposed packages. Review these details before sharing.'}
      </p>
      <textarea
        aria-label="Export preview"
        className="input text-sm"
        rows={12}
        value={text}
        onChange={(e) => (internal ? setFull : setClient)(e.target.value)}
      />
      <p className="muted text-xs mt-2">
        Changes here apply to this export only. Use Edit brief to save changes to the project.
      </p>
      <div className="flex gap-3 mt-4 flex-wrap">
        <button className="btn" disabled={!text.trim()} onClick={() => copy(text)}>
          <Copy />
          {internal ? 'Copy internal report' : 'Copy brief'}
        </button>
        <button className="btn primary" disabled={!text.trim()} onClick={download}>
          <FileDown />
          Download .md
        </button>
      </div>
    </>
  );
}
