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
        body: JSON.stringify({
          tier,
          answers: Object.fromEntries(Object.entries(answers).filter(([, value]) => value.trim())),
        }),
      });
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
      fail('Could not submit. Please try again.');
    } finally {
      loading(false);
    }
  }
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
