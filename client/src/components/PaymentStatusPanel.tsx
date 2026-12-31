import type {
  Payment,
  PaymentProvider,
  ProviderEnvironment,
} from '../types/payment';
import { formatCurrency } from '../utilities/formatCurrency';
import {
  getPaymentPresentation,
  isSimulatedPayment,
  type StatusTone,
} from '../utilities/status';

const TONE_ICON_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-paper-deep text-ink-soft',
  info: 'bg-info-soft text-info',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
};

const PROVIDER_LABELS: Record<PaymentProvider, string> = {
  manual: 'Pagamento manual',
  mock: 'Provedor mock',
  'juntos-se-faz': 'Juntos Se Faz',
};

const ENVIRONMENT_LABELS: Record<ProviderEnvironment, string> = {
  staging: 'Staging (simulado)',
  mock: 'Mock (simulação local)',
};

const ENVIRONMENT_NOTICES: Record<
  ProviderEnvironment,
  { title: string; body: string }
> = {
  staging: {
    title: 'Ambiente de staging — pagamento simulado',
    body: 'O gateway de staging da Juntos Se Faz simula as operações e não as persiste. Esta não é uma confirmação de pagamento real: nenhum dinheiro real é movimentado, e os códigos PIX simulados não podem ser pagos nem transferir dinheiro real.',
  },
  mock: {
    title: 'Ambiente mock — simulação local',
    body: 'O provedor mock local foi utilizado, portanto nenhum gateway de pagamento foi contatado. Esta não é uma confirmação de pagamento real: nenhum dinheiro real é movimentado, e os códigos PIX do mock não podem ser pagos nem transferir dinheiro real.',
  },
};

const GENERIC_SIMULATION_NOTICE = {
  title: 'Pagamento simulado',
  body: 'Este pagamento foi simulado. Não é uma confirmação de pagamento real e nenhum dinheiro real foi movimentado.',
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

interface PaymentStatusPanelProps {
  payment: Payment | null;
}

export function PaymentStatusPanel({ payment }: PaymentStatusPanelProps) {
  const presentation = getPaymentPresentation(payment);
  const isInProgress =
    presentation.tone === 'warning' || presentation.tone === 'info';
  const simulated = payment !== null && isSimulatedPayment(payment);
  const notice =
    payment === null || !simulated
      ? null
      : payment.providerEnvironment === null
        ? GENERIC_SIMULATION_NOTICE
        : ENVIRONMENT_NOTICES[payment.providerEnvironment];
  const instructions = payment?.instructions ?? null;
  const instructionsAreSimulated =
    payment !== null &&
    instructions !== null &&
    (simulated || !instructions.payable);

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
            <p className="eyebrow">Status do pagamento</p>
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
          <dl className="mt-7 grid gap-x-8 gap-y-4 border-t border-line pt-6 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink-soft">Valor</dt>
              <dd className="mt-1 font-medium text-ink">
                {formatCurrency(payment.amount, payment.currency)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-soft">Provedor</dt>
              <dd className="mt-1 font-medium text-ink">
                {PROVIDER_LABELS[payment.provider]}
              </dd>
            </div>
            <div>
              <dt className="text-ink-soft">Ambiente</dt>
              <dd className="mt-1 font-medium text-ink">
                {payment.providerEnvironment === null
                  ? 'Não registrado'
                  : ENVIRONMENT_LABELS[payment.providerEnvironment]}
              </dd>
            </div>
            <div>
              <dt className="text-ink-soft">Referência do pagamento</dt>
              <dd className="mt-1 break-all font-mono text-xs leading-5 text-ink">
                {payment.id}
              </dd>
            </div>
          </dl>
        )}

        {notice !== null && (
          <div
            role="note"
            aria-label="Aviso de simulação"
            className="mt-6 rounded-2xl border border-warning/25 bg-warning-soft/60 px-4 py-4 sm:px-5"
          >
            <p className="text-sm font-semibold text-ink">{notice.title}</p>
            <p className="mt-1 text-sm leading-6 text-ink-soft">
              {notice.body}
            </p>
          </div>
        )}

        {payment !== null && isInProgress && (
          <div className="mt-6 border-t border-line pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-2xl leading-tight tracking-[-0.01em] text-ink">
                Instruções PIX
              </h3>
              {instructions !== null && (
                <span className="rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-semibold text-ink-soft">
                  {instructionsAreSimulated
                    ? 'Simulado · não pagável'
                    : 'PIX'}
                </span>
              )}
            </div>

            {instructions === null ? (
              <p className="mt-3 text-sm leading-6 text-ink-soft">
                Nenhuma instrução PIX está disponível para esta tentativa de
                pagamento.
              </p>
            ) : (
              <>
                <p className="mt-2 text-sm leading-6 text-ink-soft">
                  {instructionsAreSimulated
                    ? 'Código PIX simulado — não pagável'
                    : 'Código PIX'}
                </p>
                <code className="mt-3 block whitespace-pre-wrap break-all rounded-2xl border border-line bg-paper/70 px-4 py-3 font-mono text-xs leading-5 text-ink">
                  {instructions.code}
                </code>
                <p className="mt-3 text-xs leading-5 text-ink-soft">
                  {instructionsAreSimulated
                    ? 'Este código é simulado. Não pode ser pago nem transferir dinheiro real.'
                    : 'Use este código para concluir o pagamento.'}
                </p>
              </>
            )}
          </div>
        )}

        {payment !== null && isInProgress && (
          <p className="mt-6 rounded-2xl border border-line bg-paper/70 px-4 py-3 text-sm leading-6 text-ink-soft">
            Os status de pagamento são atualizados pelos registros de pagamento
            do PixelMarket. Use “Atualizar status” para verificar novamente.
          </p>
        )}
      </div>
    </section>
  );
}
