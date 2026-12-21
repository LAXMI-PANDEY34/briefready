'use client';
import { use, useEffect, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { Review, Answers, features, levels } from '@/lib/model';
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
  useEffect(() => {
    fetch(url)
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
      .catch(() => fail('This review could not be loaded. Please check the link.'));
  }, [url]);
  async function submit() {
    loading(true);
    fail('');
    try {
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier, answers }),
      });
      if (!res.ok) throw new Error();
      done(true);
      window.scrollTo(0, 0);
    } catch {
      fail('Could not submit. Please try again.');
    } finally {
      loading(false);
    }
  }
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
      {!data ? (
        <p className="note mt-6">{error || 'Opening review…'}</p>
      ) : (
        <>
          {sent ? (
            <div className="card pane mt-6">
              <CheckCircle2 size={32} color="var(--forest)" />
              <h2 className="my-4">Feedback sent</h2>
              <p className="muted">
                Your {levels[tier]} preference and answers have been shared with the project owner. No
                payment or contract is involved.
              </p>
              <button className="btn mt-5" onClick={() => done(false)}>
                Edit response
              </button>
            </div>
          ) : (
            <>
              <p className="muted my-4">
                Try each interactive concept, choose your preferred scope and answer the questions below.
                Estimates are illustrative, not a final quote.
              </p>
              <div className="card">
                <Simulator
                  visual={answers['Visual style']}
                  kind={data.kind}
                  brand={data.brand}
                  tier={tier}
                  select={select}
                />
              </div>
              <section className="card pane mt-6">
                <h2>Your selection: {levels[tier]}</h2>
                <p className="muted mt-2">{features(data.kind, tier).join(' · ')}</p>
                {data.questions.map((q) => (
                  <div className="decision" key={q.label}>
                    <Question
                      item={q}
                      value={answers[q.label] || ''}
                      change={(v) => set({ ...answers, [q.label]: v })}
                    />
                  </div>
                ))}
                {error && <p role="alert">{error}</p>}
                <button
                  className="btn primary mt-5"
                  disabled={busy || data.questions.some((q) => !answers[q.label]?.trim())}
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
