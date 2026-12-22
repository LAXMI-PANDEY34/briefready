'use client';
import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  ListChecks,
  LockKeyhole,
  Maximize,
  Minimize,
  Monitor,
  Pencil,
  Smartphone,
} from 'lucide-react';
import { featureLabels, includesFeature, isExclusion, type resolve } from '@/lib/model';
import { duration, estimate, money, type Scope } from '@/lib/scope';
import ScopeEditor from './ScopeEditor';
import { Modal } from './Common';
import Prototype from './Prototype';

function Layers({ index }: { index: number }) {
  const [top, mid, low] = [
    ['#dddec5', '#a0ae89', '#808c67'],
    ['#abc6b3', '#618b78', '#264d3d'],
    ['#f2c9a7', '#de915e', '#ae4e28'],
  ][index];
  return (
    <svg className="level-icon" viewBox="0 0 46 46" width="44" height="44" aria-hidden>
      {Array.from({ length: index + 1 }, (_, i) => (
        <g key={i} transform={`translate(0 ${12 + index * 4 - i * 8})`}>
          <path d="M3 10v4q0 2 3 3l15 7q2 1 4 0l15-7q3-1 3-3v-4" fill={low} />
          <path d="M3 10v4q0 2 3 3l15 7 2 .5V17" fill={mid} />
          <path
            d="M4 8.6 20.5.8a6 6 0 0 1 5 0L42 8.6q2 1.4 0 2.8l-16.5 7.8a6 6 0 0 1-5 0L4 11.4q-2-1.4 0-2.8"
            fill={i === index ? top : mid}
            stroke="white"
            strokeWidth="1"
          />
        </g>
      ))}
    </svg>
  );
}

function ScopeCheck({
  evidence,
  selected,
  onMore,
}: {
  evidence: ReturnType<typeof resolve>;
  selected: Scope['packages'][number];
  onMore?: () => void;
}) {
  const requested: string[] = [];
  const reviewed: string[] = [];
  const unclear: string[] = [];
  const excluded: string[] = [];
  const suggested = new Set(selected.features);

  for (const item of evidence) {
    const { label, quote, decision } = item;
    if (label === 'Project type' && item.resolved) suggested.delete(decision || quote);
    if (!featureLabels.includes(label)) continue;

    // A matching feature doesn't establish that related extras were requested too.
    const match = selected.features.find((feature) => includesFeature([feature], label));
    if (match) suggested.delete(match);
    const sourced = item.start >= 0 && !!quote.trim();
    const source = sourced && !onMore ? `${label} “${quote}”` : label;
    const outside = match ? '' : ` (outside ${selected.name})`;
    if (!item.conflict && isExclusion(decision || quote)) {
      const name = decision ? label : source;
      excluded.push(match ? `${name} (still in ${selected.name})` : name);
    } else if (!item.resolved) {
      unclear.push(match ? `${source} (in ${selected.name})` : source);
    } else if (item.status === 'Confirmed' && sourced && !isExclusion(quote)) {
      requested.push(source + outside);
    } else {
      reviewed.push(label + outside);
    }
  }

  function line(title: string, items: string[], warning = false) {
    if (!items.length) return null;
    const short = onMore && items.length > 4;
    return (
      <p>
        <strong className={warning ? 'text-[var(--rust)]' : 'text-[var(--forest)]'}>
          {title}:{' '}
        </strong>
        {(short ? items.slice(0, 4) : items).join(' · ')}
        {short && (
          <button className="link ml-1" onClick={onMore} aria-haspopup="dialog">
            +{items.length - 4} more
          </button>
        )}
      </p>
    );
  }

  return (
    <div
      className="muted my-4 text-[13px] leading-relaxed [overflow-wrap:anywhere]"
      aria-live="polite"
    >
      {line('Requested in brief', requested.length ? requested : ['No confirmed features found'])}
      {line('Added in review', reviewed)}
      {line('Excluded', excluded, true)}
      {line('Unclear', unclear, true)}
      {line(`${selected.name} suggestions · not yet confirmed`, [...suggested])}
    </div>
  );
}

export default function Simulator({
  scope,
  tier,
  select,
  visual,
  onSave,
  shared,
  evidence,
}: {
  scope: Scope;
  tier: number;
  select: (n: number) => void;
  visual?: string;
  onSave?: (scope: Scope) => void;
  shared?: boolean;
  evidence?: ReturnType<typeof resolve>;
}) {
  const { brand, packages } = scope;
  const levels = packages.map((option) => option.name);
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(false),
    [expanded, setExpanded] = useState(false),
    [details, setDetails] = useState(false);
  const selected = packages[tier];
  const included = selected.features;
  const rows = [...new Set(packages.flatMap((option) => option.features))];
  const browser = (
    <div className={'browser ' + (phone ? 'phone' : '')}>
      <div className="browser-bar flex items-center justify-between">
        <div className="lights flex gap-1.5">
          <i />
          <i />
          <i />
        </div>
        <div className="url flex items-center gap-1.5">
          <LockKeyhole size={12} />
          {brand
            .replace(/&/g, 'and')
            .replace(/[^a-z0-9]/gi, '')
            .toLowerCase() || 'preview'}
          .example
        </div>
        <div className="flex items-center gap-1">
          <button
            aria-label="Desktop preview"
            aria-pressed={!phone}
            title="Desktop"
            className="icon-btn"
            onClick={() => setPhone(false)}
          >
            <Monitor />
          </button>
          <button
            aria-label="Mobile preview"
            aria-pressed={phone}
            title="Mobile"
            className="icon-btn"
            onClick={() => setPhone(true)}
          >
            <Smartphone />
          </button>
          <span className="separator" />
          <button
            className="icon-btn"
            title={expanded ? 'Exit fullscreen' : 'Expand preview'}
            aria-label={expanded ? 'Exit fullscreen' : 'Expand preview'}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <h3 className="sr-only">Interactive preview: {selected.name}</h3>
      <div className="view">
        <Prototype visual={visual} key={JSON.stringify(scope) + tier} scope={scope} tier={tier} />
      </div>
    </div>
  );
  return (
    <div className="simulator">
      <h2 className="sr-only">Compare proposed packages</h2>
      <div className="scope-tools">
        <span>{brand} · Illustrative proposal, not a quote</span>
        {onSave && (
          <button className="link" onClick={() => setEditing(true)}>
            <Pencil size={15} /> Edit scope
          </button>
        )}
      </div>
      {editing && onSave && (
        <ScopeEditor
          initial={scope}
          shared={shared}
          close={() => setEditing(false)}
          save={(next) => {
            onSave(next);
            setEditing(false);
          }}
        />
      )}
      <div className="grid grid-cols-3 levels" aria-label="Scope options">
        {packages.map(({ name, price, features }, i) => (
          <button
            key={name}
            onClick={() => select(i)}
            aria-pressed={tier === i}
            className="level flex items-center text-left"
          >
            <Layers index={i} />
            <span>
              <strong>{name}</strong>
              <small>
                {price === null
                  ? `${features.length} ${features.length === 1 ? 'feature' : 'features'}`
                  : money(price, scope.currency)}
              </small>
            </span>
            {tier === i && (
              <span className="picked">
                <Check size={12} strokeWidth={3.3} />
              </span>
            )}
          </button>
        ))}
      </div>
      {evidence && (
        <ScopeCheck evidence={evidence} selected={selected} onMore={() => setDetails(true)} />
      )}
      {expanded ? (
        <Modal wide title={`${brand} · ${levels[tier]} demo`} onClose={() => setExpanded(false)}>
          {browser}
        </Modal>
      ) : (
        browser
      )}
      <div className="sim-summary flex items-center">
        <span>
          <Clock3 />
          {selected.days ? duration(selected.days) : 'Timing open'}
        </span>
        <span>
          <ListChecks />
          {included.length} {included.length === 1 ? 'feature' : 'features'}
        </span>
        <button className="link ml-auto" onClick={() => setDetails(true)}>
          View scope <ChevronRight size={16} />
        </button>
      </div>
      {details && (
        <Modal title={`${levels[tier]} scope`} onClose={() => setDetails(false)}>
          <p className="muted">{estimate(scope, tier) || 'Price and timing not yet set'}</p>
          {evidence && <ScopeCheck evidence={evidence} selected={selected} />}
          <table className="scope-table mt-6">
            <thead>
              <tr>
                <th>Proposed features</th>
                {levels.map((l, i) => (
                  <th key={l}>
                    <button
                      className={tier === i ? 'selected' : ''}
                      aria-pressed={tier === i}
                      onClick={() => select(i)}
                    >
                      {l}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item}>
                  <th scope="row">{item}</th>
                  {levels.map((l, i) => (
                    <td key={l} className={tier === i ? 'selected' : ''}>
                      {packages[i].features.includes(item) ? (
                        <Check size={16} aria-label="Included" />
                      ) : (
                        <span aria-label="Not included">–</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note mt-5">
            Only checked features are proposed for each package. The demo may show other
            interactions. Confirm features, pricing and timing before agreeing to a quote.
          </p>
          <button className="btn primary w-full mt-5" onClick={() => setDetails(false)}>
            Back to simulator <ArrowRight size={16} />
          </button>
        </Modal>
      )}
    </div>
  );
}
