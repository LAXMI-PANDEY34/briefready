import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { categories, suggestedScope, types, type Kind } from '@/lib/model';
import { currencies, type Scope } from '@/lib/scope';
import { Modal } from './Common';

function Amount({
  label,
  days,
  value,
  change,
}: {
  label: string;
  days?: boolean;
  value: number | null;
  change: (amount: number | null) => void;
}) {
  return (
    <input
      className="input"
      type="number"
      aria-label={label}
      min={days ? 1 : 0}
      max={days ? 3650 : 999999999}
      step={days ? 1 : 0.01}
      placeholder="Not set"
      value={value ?? ''}
      onChange={(e) => change(e.target.value === '' ? null : e.target.valueAsNumber)}
    />
  );
}

export default function ScopeEditor({
  initial,
  shared,
  close,
  save,
}: {
  initial: Scope;
  shared?: boolean;
  close: () => void;
  save: (scope: Scope) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const patch = (changes: Partial<Scope>) => {
    setError('');
    setDraft((current) => ({ ...current, ...changes }));
  };
  const updatePackage = (i: number, changes: Partial<Scope['packages'][number]>) =>
    patch({
      packages: draft.packages.map((item, index) => (index === i ? { ...item, ...changes } : item)),
    });
  const updateItem = (i: number, changes: Partial<Scope['items'][number]>) =>
    patch({ items: draft.items.map((item, index) => (index === i ? { ...item, ...changes } : item)) });
  const creative = draft.kind === 'digital' || draft.kind === 'portfolio';
  const interaction =
    draft.kind === 'portfolio'
      ? 'Inquiries'
      : draft.kind === 'digital'
        ? 'Task board'
        : draft.kind === 'services' || draft.kind === 'studio'
          ? 'Bookings'
          : 'Checkout';
  const validPrice = (n: number | null) =>
    n === null || (n >= 0 && n <= 999999999 && Number(n.toFixed(2)) === n);
  function submit() {
    const packages = draft.packages.map((item) => ({
      ...item,
      name: item.name.trim(),
      features: [...new Set(item.features.map((text) => text.trim()).filter(Boolean))],
    }));
    if (
      packages.some((item) => !item.name) ||
      new Set(packages.map((p) => p.name.toLowerCase())).size < packages.length
    )
      return setError('Give each package a distinct name.');
    for (const item of packages) {
      if (!item.features.length || item.features.length > 30 || item.features.some((f) => f.length > 80))
        return setError(`${item.name} needs 1–30 features of up to 80 characters each.`);
      if (
        !validPrice(item.price) ||
        (item.days !== null && (!Number.isInteger(item.days) || item.days < 1 || item.days > 3650))
      )
        return setError(`Check the price and duration for ${item.name}.`);
    }
    if (
      !draft.brand.trim() ||
      !draft.headline.trim() ||
      draft.items.some((i) => !i.name.trim() || !validPrice(i.price))
    )
      return setError('Check the brand, headline and items under Preview.');
    const next = {
      ...draft,
      packages,
      brand: draft.brand.trim(),
      headline: draft.headline.trim(),
      items: draft.items.map((item) => ({ ...item, name: item.name.trim() })),
    };
    if (JSON.stringify(next) === JSON.stringify(initial)) close();
    else save(next);
  }
  return (
    <Modal title="Edit scope" onClose={close}>
      <form
        className="scope-editor"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex gap-2">
          <button
            type="button"
            className="chip"
            aria-pressed={!preview}
            onClick={() => setPreview(false)}
          >
            Packages
          </button>
          <button type="button" className="chip" aria-pressed={preview} onClick={() => setPreview(true)}>
            Preview
          </button>
        </div>
        {!preview ? (
          <>
            <p className="muted">
              Set your own estimates, or leave them blank. Prices use the selected currency without
              conversion.
            </p>
            <label>
              Currency
              <select
                className="input"
                value={draft.currency}
                onChange={(e) => patch({ currency: e.target.value })}
              >
                {currencies.map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </label>
            {draft.packages.map((item, i) => (
              <fieldset className="package-fields" key={i}>
                <legend>Option {i + 1}</legend>
                <label>
                  Name
                  <input
                    className="input"
                    aria-label={`Package ${i + 1} name`}
                    maxLength={24}
                    required
                    value={item.name}
                    onChange={(e) => updatePackage(i, { name: e.target.value })}
                  />
                </label>
                <label>
                  Price ({draft.currency})
                  <Amount
                    label={`Package ${i + 1} price`}
                    value={item.price}
                    change={(price) => updatePackage(i, { price })}
                  />
                </label>
                <label>
                  Days
                  <Amount
                    label={`Package ${i + 1} days`}
                    days
                    value={item.days}
                    change={(days) => updatePackage(i, { days })}
                  />
                </label>
                <label className="col-span-full">
                  Demo interaction
                  <select
                    className="input"
                    aria-label={`Package ${i + 1} demo`}
                    value={item.demo ?? i}
                    onChange={(e) => updatePackage(i, { demo: Number(e.target.value) })}
                  >
                    <option value={0}>Browse & contact</option>
                    <option value={1}>{interaction}</option>
                    <option value={2}>{interaction} + activity history</option>
                  </select>
                </label>
                <label>
                  Features · one per line
                  <textarea
                    className="input"
                    aria-label={`Package ${i + 1} features`}
                    rows={4}
                    required
                    value={item.features.join('\n')}
                    onChange={(e) => updatePackage(i, { features: e.target.value.split('\n') })}
                  />
                </label>
              </fieldset>
            ))}
          </>
        ) : (
          <>
            <p className="muted">
              Choose an interactive demo. Switching layouts replaces its sample headline and items, not
              your packages.
            </p>
            <label>
              Preview layout
              <select
                className="input"
                value={draft.kind}
                onChange={(e) => {
                  const { kind, items, headline } = suggestedScope(e.target.value as Kind, draft.brand);
                  patch({ kind, items, headline });
                }}
              >
                {types.map((kind) => (
                  <option key={kind} value={kind}>
                    {categories[kind]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Brand name
              <input
                className="input"
                value={draft.brand}
                required
                maxLength={100}
                onChange={(e) => patch({ brand: e.target.value })}
              />
            </label>
            <label>
              Headline
              <textarea
                className="input"
                aria-label="Headline"
                value={draft.headline}
                required
                maxLength={60}
                rows={2}
                onChange={(e) => patch({ headline: e.target.value })}
              />
            </label>
            <label>
              About
              <textarea
                className="input"
                rows={2}
                value={draft.about}
                maxLength={300}
                onChange={(e) => patch({ about: e.target.value })}
              />
            </label>
            <label>
              Contact details
              <input
                className="input"
                value={draft.contact}
                maxLength={180}
                onChange={(e) => patch({ contact: e.target.value })}
              />
            </label>
            <h3>Preview items{!creative && ` · ${draft.currency}`}</h3>
            {draft.items.map((item, i) => (
              <div className="preview-item" key={i}>
                <input
                  className="input"
                  aria-label={`Item ${i + 1} name`}
                  value={item.name}
                  maxLength={50}
                  required
                  onChange={(e) => updateItem(i, { name: e.target.value })}
                />
                {!creative && (
                  <Amount
                    label={`Item ${i + 1} price`}
                    value={item.price}
                    change={(price) => updateItem(i, { price })}
                  />
                )}
                <button
                  type="button"
                  aria-label={`Remove item ${i + 1}`}
                  className="icon-btn"
                  disabled={draft.items.length === 1}
                  onClick={() => patch({ items: draft.items.filter((_, index) => i !== index) })}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="link"
              disabled={draft.items.length >= 12}
              onClick={() => patch({ items: [...draft.items, { name: '', price: null }] })}
            >
              <Plus size={16} /> Add item
            </button>
          </>
        )}
        <div className="editor-actions">
          <p className="muted text-xs mb-2">
            These settings are visible in shared reviews.{' '}
            {shared &&
              'Saving changes disconnects the current link and reply. The old link stays accessible. Share again for a new link.'}
          </p>
          {error && (
            <p className="text-red-800" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button type="button" className="btn" onClick={close}>
              Cancel
            </button>
            <button className="btn primary">Save scope</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
