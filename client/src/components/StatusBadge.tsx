import type { StatusTone } from '../utilities/status';

const TONE_BADGE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-line bg-paper text-ink-soft',
  info: 'border-info/20 bg-info-soft text-info',
  warning: 'border-warning/20 bg-warning-soft text-warning',
  success: 'border-success/20 bg-success-soft text-success',
  danger: 'border-danger/20 bg-danger-soft text-danger',
};

const TONE_DOT_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-ink-soft/55',
  info: 'bg-info',
  warning: 'bg-warning',
  success: 'bg-success',
  danger: 'bg-danger',
};

interface StatusBadgeProps {
  label: string;
  tone: StatusTone;
}

export function StatusBadge({ label, tone }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${TONE_BADGE_CLASSES[tone]}`}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${TONE_DOT_CLASSES[tone]}`}
      />
      {label}
    </span>
  );
}
