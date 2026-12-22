'use client';

import { Play } from 'lucide-react';
import { useState } from 'react';
import { Modal } from './Common';
import styles from './ProductDemo.module.css';

export default function ProductDemo({ compact = false }: { compact?: boolean }) {
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <button
        type="button"
        className={compact ? styles.guide : styles.cover}
        aria-label={compact ? 'Watch guide' : 'Watch demo 0:24 — How BriefReady works'}
        aria-haspopup="dialog"
        onClick={() => setPlaying(true)}
      >
        {compact ? (
          <>
            <Play aria-hidden="true" fill="currentColor" /> Watch guide
          </>
        ) : (
          <span className={styles.play}>
            <Play aria-hidden="true" fill="currentColor" /> Watch demo <span>0:24</span>
          </span>
        )}
      </button>
      {playing && (
        <Modal title="How BriefReady works" wide onClose={() => setPlaying(false)}>
          <video
            className={styles.movie}
            aria-label="BriefReady product demo"
            aria-describedby="demo-description"
            src="/briefready-demo.mp4"
            width="1440"
            height="720"
            controls
            autoPlay
            muted
            playsInline
          />
          <p id="demo-description" className="sr-only">
            Paste a client message and select Analyze brief. The report confirms online ordering,
            flags “launch soon” as unclear and notes the missing budget. Edit the follow-up
            questions, preview and confirm the Google Form, then select Download PDF to save the
            brief.
          </p>
        </Modal>
      )}
    </>
  );
}
