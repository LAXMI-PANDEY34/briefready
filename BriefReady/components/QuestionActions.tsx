import { Check, Copy, Mail, MessageCircle } from 'lucide-react';
import type { FormDraft } from '@/lib/model';
import { questionText } from '@/lib/report';
import styles from './FollowUp.module.css';

const formats = [
  { id: 'text', label: 'Copy questions', action: 'Copy questions', Icon: Copy },
  { id: 'whatsapp', label: 'WhatsApp', action: 'Copy for WhatsApp', Icon: MessageCircle },
  { id: 'email', label: 'Email', action: 'Copy for email', Icon: Mail },
] as const;

function message(draft: FormDraft, format: (typeof formats)[number]['id']) {
  if (format === 'text') return questionText(draft);
  const title = draft.title.trim();
  const questions = questionText({ ...draft, title: '' }).trim();
  if (format === 'whatsapp') {
    return `Hi! Could you reply with your answers by number?\n\n*${title}*\n${questions}\n\nThanks!`;
  }
  return `Subject: ${title}\n\nHi,\n\nThanks for sharing the brief. Could you help me confirm the following details before we finalize the scope?\n\n${questions}\n\nThanks for your time!`;
}

export default function QuestionActions({
  draft,
  disabled,
  copied,
  copy,
}: {
  draft: FormDraft;
  disabled: boolean;
  copied: string;
  copy: (text: string, label: string) => void;
}) {
  return (
    <div className={styles.copyGroup} role="group" aria-label="Copy all questions">
      {formats.map(({ id, label, action, Icon }) => (
        <button
          key={id}
          className={id === 'text' ? 'btn primary' : 'btn'}
          aria-label={action}
          title={action}
          disabled={disabled}
          onClick={() => copy(message(draft, id), id)}
        >
          {copied === id ? <Check /> : <Icon />}
          {copied === id ? 'Copied' : label}
        </button>
      ))}
      <span role="status" className="sr-only">
        {copied && 'Questions copied to clipboard.'}
      </span>
    </div>
  );
}
