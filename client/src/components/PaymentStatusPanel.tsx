import type { Payment } from '../types/payment';
import { formatCurrency } from '../utilities/formatCurrency';
import {
  PAYMENT_NOT_STARTED_PRESENTATION,
  PAYMENT_STATUS_PRESENTATION,
  type StatusPresentation,
  type StatusTone,
} from '../utilities/status';

const TONE_ICON_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-paper-deep text-ink-soft',
  info: 'bg-info-soft text-info',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
};

function StatusIcon({ tone }: { tone: StatusTone }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-7"
      aria-hidden="true"
    >
      {tone === 'success' && <path d="m5 12.5 4.2 4.2L19 7" />}
      {tone === 'danger' && <path d="m7 7 10 10M17 7 7 17" />}
      {tone === 'warning' && (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.5V12l3 2" />
        </>
      )}
      {tone === 'info' && (
        <>
          <path d="M20 12a8 8 0 0 1-13.7 5.6" />
          <path d="M4 12a8 8 0 0 1 13.7-5.6" />
          <path d="M17.7 3v3.4h-3.4M6.3 21v-3.4h3.4" />
        </>
      )}
      {tone === 'neutral' && <path d="M6 12h12" />}
    </svg>
  );
}

function getPresentation(payment: Payment | null): StatusPresentation {
  if (payment === null) {
    return PAYMENT_NOT_STARTED_PRESENTATION;
  }

  return PAYMENT_STATUS_PRESENTATION[payment.status];
}

interface PaymentStatusPanelProps {
  payment: Payment | null;
}

export function PaymentStatusPanel({ payment }: PaymentStatusPanelProps) {
  const presentation = getPresentation(payment);
  const isInProgress =
    presentation.tone === 'warning' || presentation.tone === 'info';

  return (
    <section
      aria-labelledby="payment-status-heading"
      className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start gap-4 sm:gap-5">
          <span
            className={`grid size-14 shrink-0 place-items-center rounded-2xl sm:size-16 ${TONE_ICON_CLASSES[presentation.tone]}`}
          >
            <StatusIcon tone={presentation.tone} />
          </span>
          <div className="min-w-0">
            <p className="eyebrow">Payment status</p>
            <h2
              id="payment-status-heading"
              className="mt-1.5 font-display text-3xl leading-[1.08] tracking-[-0.01em] text-ink sm:text-4xl"
            >
              {presentation.label}
            </h2>
          </div>
        </div>

        <p className="mt-5 max-w-2xl text-base leading-7 text-ink-soft">
          {presentation.description}
        </p>

        {payment !== null && (
          <dl className="mt-7 grid gap-x-8 gap-y-4 border-t border-line pt-6 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-ink-soft">Amount</dt>
              <dd className="mt-1 font-medium text-ink">
                {formatCurrency(payment.amount, payment.currency)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-soft">Method</dt>
              <dd className="mt-1 font-medium text-ink">Manual payment</dd>
            </div>
            <div>
              <dt className="text-ink-soft">Payment reference</dt>
              <dd className="mt-1 break-all font-mono text-xs leading-5 text-ink">
                {payment.id}
              </dd>
            </div>
          </dl>
        )}

        {payment !== null && isInProgress && (
          <p className="mt-6 rounded-2xl border border-line bg-paper/70 px-4 py-3 text-sm leading-6 text-ink-soft">
            Payment statuses are updated by PixelMarket&apos;s payment records.
            Use “Refresh status” to check again.
          </p>
        )}
      </div>
    </section>
  );
}
