import { useState } from 'react';
import { ArrowUpRight, BookmarkPlus, FileText, Pencil, Trash2 } from 'lucide-react';
import { examples } from '@/lib/model';

export type SavedTemplate = { id: string; title: string; text: string };

export default function Templates({
  templates,
  save,
  draft,
  busy,
  onSelect,
  example,
}: {
  templates: SavedTemplate[];
  save: (templates: SavedTemplate[]) => void;
  draft: string;
  busy: boolean;
  onSelect: (item: SavedTemplate) => void;
  example: (item: (typeof examples)[number]) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [text, setText] = useState(draft);
  const [deleting, setDeleting] = useState('');
  function edit(template?: SavedTemplate) {
    setEditing(template?.id ?? '');
    setName(template?.title ?? '');
    setText(template?.text ?? draft);
    setDeleting('');
  }
  if (editing !== null)
    return (
      <form
        className="scope-editor"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || text.trim().length < 3) return;
          const template = { id: editing || crypto.randomUUID(), title: name.trim(), text: text.trim() };
          save(
            editing
              ? templates.map((item) => (item.id === editing ? template : item))
              : [template, ...templates],
          );
          setEditing(null);
        }}
      >
        <label>
          Template name
          <input
            autoFocus
            className="input"
            value={name}
            required
            maxLength={70}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Template brief
          <textarea
            className="input"
            rows={7}
            value={text}
            required
            maxLength={3000}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <p className="muted">
          Remove private details before reusing this brief. Templates stay in this browser.
        </p>
        <div className="flex gap-2 justify-end">
          <button type="button" className="btn" onClick={() => setEditing(null)}>
            Cancel
          </button>
          <button className="btn primary" disabled={!name.trim() || text.trim().length < 3}>
            Save template
          </button>
        </div>
      </form>
    );
  return (
    <>
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
        <h3>My templates</h3>
        <button className="link" onClick={() => edit()}>
          <BookmarkPlus size={17} /> New template
        </button>
      </div>
      <p className="muted">
        {templates.length
          ? 'Open a copy to edit before analyzing.'
          : 'Save a reusable brief from scratch or from the current draft.'}
      </p>
      {templates.map((t) => (
        <div key={t.id} className="project-item flex gap-2 items-center">
          {deleting === t.id ? (
            <>
              <span className="truncate flex-1">Delete {t.title}?</span>
              <button className="link" onClick={() => setDeleting('')}>
                Cancel
              </button>
              <button
                className="link"
                onClick={() => save(templates.filter((item) => item.id !== t.id))}
              >
                Delete
              </button>
            </>
          ) : (
            <>
              <button
                disabled={busy}
                className="flex items-center gap-2 flex-1 min-w-0"
                onClick={() => onSelect(t)}
              >
                <FileText size={18} />
                <span className="truncate">{t.title}</span>
              </button>
              <button
                className="icon-btn"
                aria-label={`Edit template ${t.title}`}
                onClick={() => edit(t)}
              >
                <Pencil />
              </button>
              <button
                className="icon-btn"
                aria-label={`Delete template ${t.title}`}
                onClick={() => setDeleting(t.id)}
              >
                <Trash2 />
              </button>
            </>
          )}
        </div>
      ))}
      <h3 className="mt-6 mb-3">Sample briefs</h3>
      <div className="template-gallery">
        {examples.map((t) => (
          <button disabled={busy} className="template" onClick={() => example(t)} key={t.name}>
            <img src={`/${t.image}.webp`} alt="" />
            <span>
              {t.name} <ArrowUpRight size={18} />
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
