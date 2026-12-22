import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUp } from 'lucide-react';
import { Logo } from './Common';
import styles from './PolicyDocument.module.css';

type Section = { id: string; heading: string; content: ReactNode };

export default function PolicyDocument({
  title,
  summary,
  sections,
}: {
  title: ReactNode;
  summary: string;
  sections: Section[];
}) {
  const entries = [
    ...sections,
    {
      id: 'contact',
      heading: 'Contact BriefReady',
      content: (
        <p>
          For questions or to request removal of a shared review, use the support email on the Google
          consent screen or ask the{' '}
          <a href="https://github.com/LAXMI-PANDEY34/briefready/issues">BriefReady maintainers</a> for a
          private way to get in touch. GitHub issues are public. Never post client details, form links or
          review links there.
        </p>
      ),
    },
  ];

  return (
    <div className={styles.page} id="top">
      <header className={styles.bar}>
        <Link href="/" aria-label="BriefReady home">
          <Logo />
        </Link>
        <Link className="btn" href="/#workspace">
          <ArrowLeft /> Workspace
        </Link>
      </header>
      <main>
        <header className={styles.intro}>
          <time className="eyebrow" dateTime="2026-12-23">
            Last updated December 23, 2026
          </time>
          <h1>{title}</h1>
          <p>{summary}</p>
        </header>
        <div className={styles.columns}>
          <nav className={styles.contents} aria-label="On this page">
            <p className="eyebrow">On this page</p>
            <ol>
              {entries.map(({ id, heading }) => (
                <li key={id}>
                  <a href={`#${id}`}>{heading}</a>
                </li>
              ))}
            </ol>
          </nav>
          <article className={styles.text}>
            {entries.map(({ id, heading, content }) => (
              <section key={id} id={id}>
                <h2>{heading}</h2>
                {content}
              </section>
            ))}
          </article>
        </div>
      </main>
      <footer className={styles.bar}>
        <Link href="/privacy">Privacy Policy</Link>
        <Link href="/terms">Terms of Service</Link>
        <a href="#top" className="link ml-auto">
          Back to top <ArrowUp size={16} />
        </a>
      </footer>
    </div>
  );
}
