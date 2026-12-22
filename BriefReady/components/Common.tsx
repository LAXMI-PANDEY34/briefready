'use client';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Finding } from '@/lib/model';
import Briefcase from './Briefcase';

export function Logo() {
  return (
    <span className="logo flex items-center">
      <Briefcase />
      BriefReady
    </span>
  );
}
export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={wide ? 'wide' : ''}
    >
      <div className="dialog-panel">
        <div className="dialog-heading flex items-center justify-between gap-4 mb-5">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Question({
  item,
  caption,
  value,
  change,
}: {
  item: Pick<Finding, 'label' | 'question' | 'choices'>;
  caption?: string;
  value: string;
  change: (v: string) => void;
}) {
  return (
    <div className="question" role="group" aria-label={item.question || item.label}>
      {caption && <small className="block muted mb-1">{caption}</small>}
      <p className="font-semibold mb-2">{item.question}</p>
      {item.choices.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {item.choices.map((c) => (
            <button
              type="button"
              key={c}
              className="chip"
              aria-pressed={value === c}
              onClick={() => change(c)}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      <input
        className="input"
        aria-label={caption ? `${caption}: ${item.label}` : item.label}
        placeholder={item.choices.length ? 'Choose above or write your answer' : 'Write your answer'}
        value={value}
        maxLength={400}
        onChange={(e) => change(e.target.value)}
      />
    </div>
  );
}
