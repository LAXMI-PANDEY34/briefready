import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Copy, ExternalLink, FileCheck2 } from 'lucide-react';
import type { Project, Review, ReviewAccess, Signoff as Link } from '@/lib/model';
import { closeSignoff, finalBrief, receipt, signoffStatus } from '@/lib/signoff';
import { report } from '@/lib/report';

// A sign-off has its own credentials and lifecycle, independent of Alignment.
export function useApproval(
  link: Link | undefined,
  setProjects: Dispatch<SetStateAction<Project[]>>,
) {
  const [offline, setOffline] = useState('');
  useEffect(() => {
    if (!link) return;
    let stopped = false;
    async function sync(current: Link) {
      try {
        const response = await fetch(`/api/review?id=${current.id}`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${current.ownerToken}` },
        });
        const missing = response.status === 404 || response.status === 410;
        if (!missing && !response.ok) throw new Error();
        const record: Review | null = missing ? null : await response.json();
        if (record && record.signoff !== current.text) throw new Error();
        if (stopped) return;
        setOffline('');
        if (record && JSON.stringify(record.approval) === JSON.stringify(current.approval)) return;
        setProjects((list) =>
          list.map((item) =>
            item.signoff !== current
              ? item
              : {
                  ...item,
                  ...(record
                    ? { signoff: { ...current, approval: record.approval } }
                    : closeSignoff(item)),
                },
          ),
        );
      } catch {
        if (!stopped) setOffline(current.id);
      }
    }
    const refresh = () => sync(link);
    refresh();
    window.addEventListener('focus', refresh);
    const interval = link.approval ? undefined : window.setInterval(refresh, 12000);
    return () => {
      stopped = true;
      window.removeEventListener('focus', refresh);
      window.clearInterval(interval);
    };
  }, [link, setProjects]);
  return offline === link?.id;
}

export default function Signoff({
  p,
  busy,
  setBusy,
  update,
  copy,
  revoke,
  error,
  offline,
  saved,
  inspect,
}: {
  p: Project;
  busy: boolean;
  setBusy: (value: boolean) => void;
  update: (patch: Partial<Project>) => void;
  copy: (text: string) => void;
  revoke: (link: ReviewAccess) => void;
  error: string;
  offline: boolean;
  saved: boolean;
  inspect: (label: string) => void;
}) {
  const [failure, fail] = useState('');
  const [confirm, ask] = useState(false);
  const { open } = report(p);
  const text = finalBrief(p);
  const link = p.signoff;
  const url = link
    ? `${location.origin}/review/${link.id}#reply=${encodeURIComponent(link.replyToken)}`
    : '';
  const stale = signoffStatus(p) === 'Earlier sign-off';
  async function publish() {
    if (!text || busy || link || !saved) return;
    fail('');
    setBusy(true);
    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: p.name,
          brand: '',
          kind: p.analysis!.kind,
          questions: [],
          signoff: text,
        }),
      });
      if (!res.ok) throw new Error();
      const { id, ownerToken, replyToken, expiresAt } = await res.json();
      update({ signoff: { id, ownerToken, replyToken, expiresAt, text } });
    } catch {
      fail('Could not create a sign-off link. Check the brief and try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {!saved && <p role="alert">Storage unavailable. Back up this project before leaving.</p>}
      {!link && !text ? (
        <>
          {open.length ? (
            <>
              <p>
                Resolve {open.length} open {open.length === 1 ? 'decision' : 'decisions'} before
                sending the final brief. Private notes and client replies are not confirmations.
              </p>
              <button className="btn primary" onClick={() => inspect(open[0].label)}>
                Review {open[0].label}
              </button>
            </>
          ) : (
            <p>
              Confirm a requirement and include at least one agreed deliverable before sign-off.
            </p>
          )}
        </>
      ) : (
        <>
          {link && (
            <p role="status">
              <b>
                {link.approval
                  ? `Approved by ${link.approval.name} · ${new Date(link.approval.approvedAt).toLocaleString()}`
                  : 'Awaiting sign-off'}
              </b>
            </p>
          )}
          {stale && (
            <p className="note">
              The brief has changed. This link covers only the earlier version below. Revoke it
              before sending a replacement.
            </p>
          )}
          <p className="muted">
            {link
              ? 'This is the exact copy on the server.'
              : 'Check every line before sharing this fixed copy.'}{' '}
            Anyone with the link can view it and approve once. The name is self-reported, not an
            identity-verified signature or contract.
          </p>
          <div
            className="note whitespace-pre-wrap max-h-72 overflow-auto"
            tabIndex={0}
            role="region"
            aria-label="Final brief"
          >
            {link?.text || text}
          </div>
          {!link ? (
            <>
              <p className="text-sm muted">
                The link expires in 30 days. We don’t send it automatically.
              </p>
              {text.length > 45000 ? (
                <p role="alert">Shorten this brief to 45,000 characters.</p>
              ) : (
                <button
                  className="btn primary"
                  disabled={busy || !saved || p.draft.trim() !== p.analysis?.text}
                  onClick={publish}
                >
                  <FileCheck2 />
                  {busy ? 'Please wait…' : 'Create sign-off link'}
                </button>
              )}
            </>
          ) : (
            <>
              {offline && (
                <p role="alert">Unable to check the latest approval. We’ll retry on focus.</p>
              )}
              <input
                className="input"
                aria-label="Sign-off URL"
                value={url}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
              />
              <div className="flex gap-2 flex-wrap">
                {link.approval ? (
                  <button
                    className="btn primary"
                    onClick={() => copy(receipt(link.text, link.approval!))}
                  >
                    <Copy />
                    Copy receipt
                  </button>
                ) : (
                  !stale && (
                    <button className="btn primary" onClick={() => copy(url)}>
                      <Copy />
                      Copy sign-off link
                    </button>
                  )
                )}
                <a className="btn" href={url} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  Client view
                </a>
              </div>
              <p className="text-sm muted">
                Expires {new Date(link.expiresAt).toLocaleDateString()}. Reopen this project before
                expiry to save approval here. Revocation deletes the server copy, not saved
                receipts.
              </p>
              <button
                className="link"
                disabled={busy}
                onClick={() => (confirm ? revoke(link) : ask(true))}
              >
                {confirm ? 'Confirm revocation' : 'Revoke sign-off link'}
              </button>
              {confirm && (
                <button className="link ml-4" disabled={busy} onClick={() => ask(false)}>
                  Cancel
                </button>
              )}
            </>
          )}
        </>
      )}
      {(failure || error) && <p role="alert">{failure || error}</p>}
      {p.receipts?.map((r) => (
        <details key={r.id} className="note">
          <summary className="cursor-pointer">
            Saved receipt · {r.approval.name} ·{' '}
            {new Date(r.approval.approvedAt).toLocaleDateString()}
          </summary>
          <p className="my-3 whitespace-pre-wrap">{receipt(r.text, r.approval)}</p>
          <button className="link" onClick={() => copy(receipt(r.text, r.approval))}>
            Copy receipt
          </button>
        </details>
      ))}
    </div>
  );
}
