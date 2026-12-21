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
  Smartphone,
} from 'lucide-react';
import { Kind, levels, costs, weeks, features } from '@/lib/model';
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
export default function Simulator({
  kind,
  brand,
  tier,
  select,
  visual,
}: {
  kind: Kind;
  brand: string;
  tier: number;
  select: (n: number) => void;
  visual?: string;
}) {
  const [phone, setPhone] = useState(false),
    [expanded, setExpanded] = useState(false),
    [details, setDetails] = useState(false);
  const included = features(kind, tier);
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
          .com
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
      <div className="view">
        <Prototype visual={visual} key={kind + tier + brand} kind={kind} brand={brand} tier={tier} />
      </div>
    </div>
  );
  return (
    <div className="simulator">
      <div className="grid grid-cols-3 levels" aria-label="Scope options">
        {levels.map((name, i) => (
          <button
            key={name}
            onClick={() => select(i)}
            aria-pressed={tier === i}
            className="level flex items-center text-left"
          >
            <Layers index={i} />
            <span>
              <strong>{name}</strong>
              <small>{costs[i]}</small>
            </span>
            {tier === i && (
              <span className="picked">
                <Check size={12} strokeWidth={3.3} />
              </span>
            )}
          </button>
        ))}
      </div>
      {expanded ? (
        <Modal wide title={`${brand} · ${levels[tier]} preview`} onClose={() => setExpanded(false)}>
          {browser}
        </Modal>
      ) : (
        browser
      )}
      <div className="sim-summary flex items-center">
        <span>
          <Clock3 />
          {weeks[tier]}
        </span>
        <span>
          <ListChecks />
          {included.length} features
        </span>
        <button className="link ml-auto" onClick={() => setDetails(true)}>
          View scope <ChevronRight size={16} />
        </button>
      </div>
      {details && (
        <Modal title={`${levels[tier]} scope`} onClose={() => setDetails(false)}>
          <p className="muted">
            Indicative estimate · {costs[tier]} USD · {weeks[tier]}
          </p>
          <table className="scope-table mt-6">
            <thead>
              <tr>
                <th>Features</th>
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
              {features(kind, 2).map((item) => (
                <tr key={item}>
                  <th scope="row">{item}</th>
                  {levels.map((l, i) => (
                    <td key={l} className={tier === i ? 'selected' : ''}>
                      {features(kind, i).includes(item) ? (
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
            This is a prototype, not a quote. Pricing and features are suggestions, not client-confirmed
            requirements.
          </p>
          <button className="btn primary w-full mt-5" onClick={() => setDetails(false)}>
            Back to simulator <ArrowRight size={16} />
          </button>
        </Modal>
      )}
    </div>
  );
}
