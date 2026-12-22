'use client';
import { use, useEffect, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { Review, Answers, suggestedScope } from '@/lib/model';
import { Logo, Question } from '@/components/Common';
import ProductDemo from '@/components/ProductDemo';
import Simulator from '@/components/Simulator';

export default function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params),
    url = `/api/review?id=${encodeURIComponent(id)}`;
  const [data, setData] = useState<Review>(),
    [tier, select] = useState(1),
    [answers, set] = useState<Answers>({});
  const [signer, setSigner] = useState('');
  const [approved, agree] = useState(false);
  const [error, fail] = useState(''),
    [sent, done] = useState(false),
    [busy, loading] = useState(false);
  function accessHeaders(): Record<string, string> {
    const token = new URLSearchParams(location.hash.slice(1)).get('reply');
    return token ? { Authorization: `Bearer ${token}` } : {};
  }
  useEffect(() => {
    fetch(url, { headers: accessHeaders(), cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((r: Review) => {
        setData(r);
        if (r.reply) {
          select(r.reply.tier);
          set(r.reply.answers);
          done(true);
        }
      })
      .catch(() =>
        fail(
          'This review may have expired or been revoked. Check the full link with the project owner.',
        ),
      );
  }, [url]);
  async function submit() {
    loading(true);
    fail('');
    try {
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...accessHeaders() },
        body: JSON.stringify(
          data?.signoff
            ? { approval: { name: signer.trim(), approved } }
            : {
                tier,
                answers: Object.fromEntries(
                  Object.entries(answers).filter(([, value]) => value.trim()),
                ),
              },
        ),
      });
      if (data?.signoff && (res.ok || res.status === 409)) {
        const stored = await fetch(url, { headers: accessHeaders(), cache: 'no-store' });
        if (!stored.ok) throw new Error();
        const review: Review = await stored.json();
        if (!review.approval || review.signoff !== data.signoff) throw new Error();
        setData(review);
        window.scrollTo(0, 0);
        return;
      }
      if (!res.ok) {
        fail(
          res.status === 403
            ? 'Open the full invitation link to submit feedback.'
            : res.status === 404
              ? 'This review expired or was revoked.'
              : 'Could not submit. Please try again.',
        );
        return;
      }
      done(true);
      window.scrollTo(0, 0);
    } catch {
      fail(
        data?.signoff
          ? 'Could not verify approval. Reload the link to check before retrying.'
          : 'Could not submit. Please try again.',
      );
    } finally {
      loading(false);
    }
  }
  if (data?.signoff)
    return (
      <main className="client-page" style={{ maxWidth: 760, overflowWrap: 'anywhere' }}>
        <Logo />
        <header className="project-hero mt-6">
          <div>
            <p className="eyebrow">Client sign-off</p>
            <h1>{data.name}</h1>
          </div>
        </header>
        <section className="card pane mt-6">
          <h2>Final project brief</h2>
          <p className="muted my-4">
            This is a fixed copy. If anything needs changing, contact the project owner instead of
            approving.
          </p>
          <div className="note whitespace-pre-wrap">{data.signoff}</div>
          {data.approval ? (
            <div role="status" className="mt-5">
              <h2>Approval recorded</h2>
              <p className="mt-2">
                {data.approval.name} · {new Date(data.approval.approvedAt).toLocaleString()}
              </p>
              <p className="muted mt-2">
                This name was provided by the link holder. Approval covers only this copy and cannot
                be edited.
              </p>
            </div>
          ) : (
            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!busy && approved && signer.trim().length >= 2) submit();
              }}
            >
              <p className="muted">
                Your name and approval time will be visible to the project owner and anyone with
                this link. This is not an identity-verified signature or a contract.
              </p>
              <label className="block font-medium">
                Your name
                <input
                  className="input mt-2"
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                  value={signer}
                  onChange={(e) => setSigner(e.target.value)}
                />
              </label>
              <label className="flex gap-2 items-start">
                <input
                  className="mt-1"
                  type="checkbox"
                  required
                  checked={approved}
                  onChange={(e) => agree(e.target.checked)}
                />{' '}
                I approve this exact brief and its deliverables. I understand this approval cannot
                be edited.
              </label>
              {error && <p role="alert">{error}</p>}
              <button
                className="btn primary"
                disabled={busy || !approved || signer.trim().length < 2}
              >
                <CheckCircle2 /> {busy ? 'Saving…' : 'Approve final brief'}
              </button>
            </form>
          )}
        </section>
      </main>
    );
  const scope = data && (data.scope ?? suggestedScope(data.kind, data.brand));
  return (
    <main className="client-page">
      <header className="client-heading project-hero">
        <div>
          <Logo />
          <p className="eyebrow">Client review</p>
          {data && <h1>{data.name}</h1>}
        </div>
        <ProductDemo />
      </header>
      {!data || !scope ? (
        <p className="note mt-6">{error || 'Opening review…'}</p>
      ) : (
        <>
          {sent ? (
            <div className="card pane mt-6">
              <CheckCircle2 size={32} color="var(--forest)" />
              <h2 className="my-4">Feedback sent</h2>
              <p className="muted">
                Your {scope.packages[tier].name} preference and answers have been shared with the
                project owner. No payment or contract is involved.
              </p>
              <button className="btn mt-5" onClick={() => done(false)}>
                Edit response
              </button>
            </div>
          ) : (
            <>
              <p className="muted my-4">
                Try each demo and compare the proposed features in View scope. Choose a package and
                answer the questions below. This is not a final quote.
              </p>
              <div className="card">
                <Simulator
                  visual={answers['Visual style']}
                  scope={scope}
                  tier={tier}
                  select={select}
                />
              </div>
              <section className="card pane mt-6">
                <h2>Your selection: {scope.packages[tier].name}</h2>
                <p className="muted mt-2">{scope.packages[tier].features.join(' · ')}</p>
                {data.questions.map((q) => (
                  <div className="decision" key={q.label}>
                    <Question
                      item={q}
                      caption={q.required === false ? 'Optional' : undefined}
                      value={answers[q.label] || ''}
                      change={(v) => set({ ...answers, [q.label]: v })}
                    />
                  </div>
                ))}
                {error && <p role="alert">{error}</p>}
                <button
                  className="btn primary mt-5"
                  disabled={
                    busy ||
                    data.questions.some((q) => q.required !== false && !answers[q.label]?.trim())
                  }
                  onClick={submit}
                >
                  <Send />
                  Submit feedback
                </button>
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}
