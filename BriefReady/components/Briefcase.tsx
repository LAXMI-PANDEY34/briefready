import styles from './LoadingScreen.module.css';

export default function Briefcase({ animated = false }: { animated?: boolean }) {
  return (
    <svg
      viewBox="0 0 284 244"
      fill="currentColor"
      aria-hidden="true"
      className={animated ? styles.briefcase : undefined}
    >
      {animated && (
        <g className={styles.papers} stroke="currentColor" strokeWidth="7" strokeLinejoin="round">
          <rect x="45" y="54" width="174" height="113" rx="6" fill="#dfc49a" transform="rotate(-7 132 110)" />
          <g transform="rotate(5 148 113)">
            <rect x="59" y="62" width="178" height="110" rx="6" fill="#fffbef" />
            <path d="M81 86h53m-53 20h130" strokeLinecap="round" />
          </g>
        </g>
      )}
      <path d="M0 130h284v98q0 16-16 16H16q-16 0-16-16Z" />
      <g className={animated ? styles.lid : undefined}>
        <path d="M74 48V16Q74 0 90 0h104q16 0 16 16v32h-15V17q0-2-2-2H91q-2 0-2 2v31Z" />
        <path d="M0 117V62q0-16 16-16h252q16 0 16 16v55Z" />
        <rect x="105" y="92" width="74" height="64" rx="7" fill="var(--beige, var(--parchment))" />
        <rect className={animated ? styles.clasp : undefined} x="120" y="106" width="44" height="36" />
      </g>
      {animated && (
        <g className={styles.click} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
          <path d="M-25 124h-19m22-17-13-10m13 44-13 10M309 124h19m-22-17 13-10m-13 44 13 10" />
        </g>
      )}
    </svg>
  );
}
