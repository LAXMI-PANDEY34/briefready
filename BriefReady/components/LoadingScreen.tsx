'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Briefcase from './Briefcase';
import styles from './LoadingScreen.module.css';

export default function LoadingScreen({ children }: { children: ReactNode }) {
  const screen = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // The intro starts in the server-rendered HTML. Don't replay it on hydration.
    const fade = screen.current?.getAnimations?.()[0];
    const finish = () => setLoading(false);
    if (fade) fade.finished.then(finish, finish);
    else finish();
  }, []);

  return (
    <>
      {loading && (
        <div ref={screen} className={styles.screen} role="status" aria-label="Loading BriefReady">
          <div className={styles.brand} aria-hidden="true">
            <Briefcase animated />
            BriefReady
            <div className={styles.track} />
          </div>
        </div>
      )}
      <div inert={loading}>{children}</div>
    </>
  );
}
