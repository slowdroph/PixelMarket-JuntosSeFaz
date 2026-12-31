import type { ReactNode } from 'react';

type FeedbackTone = 'neutral' | 'error' | 'empty';

interface FeedbackPanelProps {
  title: string;
  message: string;
  action?: ReactNode;
  tone?: FeedbackTone;
  titleAs?: 'h1' | 'h2';
}

const TONE_STYLES: Record<
  FeedbackTone,
  { panel: string; icon: string; glyph: string }
> = {
  neutral: {
    panel: 'border-line bg-surface',
    icon: 'bg-paper-deep text-ink-soft',
    glyph: '·',
  },
  error: {
    panel: 'border-danger/20 bg-surface',
    icon: 'bg-danger-soft text-danger',
    glyph: '!',
  },
  empty: {
    panel: 'border-dashed border-ink/20 bg-surface/70',
    icon: 'bg-paper-deep text-ink-soft',
    glyph: '□',
  },
};

export function FeedbackPanel({
  title,
  message,
  action,
  tone = 'neutral',
  titleAs = 'h2',
}: FeedbackPanelProps) {
  const styles = TONE_STYLES[tone];
  const Heading = titleAs;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-3xl border px-6 py-14 text-center shadow-card sm:px-10 sm:py-16 ${styles.panel}`}
    >
      <span
        aria-hidden="true"
        className={`mx-auto grid size-12 place-items-center rounded-2xl text-xl font-semibold ${styles.icon}`}
      >
        {styles.glyph}
      </span>
      <Heading className="mt-5 font-display text-3xl leading-tight tracking-[-0.01em] text-ink sm:text-4xl">
        {title}
      </Heading>
      <p className="mx-auto mt-3 max-w-lg text-base leading-7 text-ink-soft">
        {message}
      </p>
      {action !== undefined && (
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {action}
        </div>
      )}
    </div>
  );
}
