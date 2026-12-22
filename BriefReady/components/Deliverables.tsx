import { useState } from 'react';
import { Check, Copy, Pencil, Plus, Trash2, X } from 'lucide-react';
import { changeTask, checklist, checklistText } from '@/lib/brief';
import { isExclusion, isUncertain, type Project } from '@/lib/model';

export default function Deliverables({
  p,
  update,
  copy,
  disabled,
}: {
  p: Project;
  update: (patch: Partial<Project>) => void;
  copy: (value: string) => void;
  disabled: boolean;
}) {
  const [edit, setEdit] = useState('');
  const [text, setText] = useState('');
  const [expanded, setExpanded] = useState(false);
  const tasks = checklist(p);
  const count = tasks.filter((t) => t.done).length;
  const invalid = isUncertain(text) || isExclusion(text);
  function start(id = '', value = '') {
    setText(value);
    setEdit(id);
  }
  const adding = edit === '__new';
  const editor = (
    <form
      className="py-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (invalid || disabled) return;
        if (adding) {
          update({
            extras: [
              ...(p.extras || []),
              { id: crypto.randomUUID(), text: text.trim(), done: false },
            ],
          });
          setExpanded(true);
        } else {
          const task = tasks.find((t) => t.id === edit);
          if (task) update(changeTask(p, task, { text: text.trim(), done: false }));
        }
        start();
      }}
    >
      <div className="flex gap-1 items-center">
        <input
          className="input flex-1 min-w-0"
          maxLength={200}
          aria-label="Deliverable"
          value={text}
          autoFocus
          onChange={(e) => setText(e.target.value)}
          placeholder="Agreed deliverable"
        />
        <button
          className="icon-btn"
          aria-label="Confirm deliverable"
          disabled={disabled || invalid}
        >
          <Check />
        </button>
        <button
          className="icon-btn"
          type="button"
          aria-label="Cancel deliverable"
          onClick={() => start()}
        >
          <X />
        </button>
      </div>
      <small className="muted">
        {text && invalid
          ? 'Uncertain or excluded items cannot be added.'
          : 'Confirm only work the client has agreed to.'}
      </small>
    </form>
  );
  return (
    <section className="delivery-block" aria-label="Deliverables checklist">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Deliverables checklist</h2>
        <span className="delivery-count" aria-live="polite">
          {count} / {tasks.length} complete
        </span>
      </div>
      {tasks.length > 0 && (
        <progress aria-label="Delivery progress" value={count} max={tasks.length} />
      )}
      {!tasks.length && (
        <p className="muted my-2">No deliverables yet. Confirm a requirement or add agreed work.</p>
      )}
      {tasks.slice(0, expanded ? tasks.length : 3).map((task) =>
        task.id === edit ? (
          <div key={task.id}>{editor}</div>
        ) : (
          <div key={task.id} className="task-row">
            <label>
              <input
                type="checkbox"
                checked={task.done}
                disabled={disabled}
                onChange={() => update(changeTask(p, task, { done: !task.done }))}
              />
              <span className={task.done ? 'line-through muted' : ''}>{task.text}</span>
              {task.manual && <small className="muted">Manual</small>}
            </label>
            <button
              className="icon-btn"
              aria-label={`Edit deliverable: ${task.text}`}
              disabled={disabled}
              onClick={() => start(task.id, task.text)}
            >
              <Pencil />
            </button>
            <button
              className="icon-btn"
              aria-label={`Remove deliverable: ${task.text}`}
              disabled={disabled}
              onClick={() => update(changeTask(p, task, { removed: true }))}
            >
              <Trash2 />
            </button>
          </div>
        ),
      )}
      {adding && editor}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-2">
        {!edit && (
          <button className="link" disabled={disabled} onClick={() => start('__new')}>
            <Plus size={15} />
            Add deliverable
          </button>
        )}
        {tasks.length > 3 && !edit && (
          <button className="link" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Show less' : `Show all ${tasks.length}`}
          </button>
        )}
        {Object.values(p.tasks || {}).some((t) => t.removed) && (
          <button
            className="link"
            disabled={disabled}
            onClick={() =>
              update({
                tasks: Object.fromEntries(
                  Object.entries(p.tasks || {}).map(([k, v]) => [k, { ...v, removed: false }]),
                ),
              })
            }
          >
            Restore removed
          </button>
        )}
        <button
          className="link ml-auto"
          disabled={disabled || !tasks.length}
          onClick={() => copy(checklistText(p))}
        >
          <Copy size={15} />
          Copy checklist
        </button>
      </div>
    </section>
  );
}
