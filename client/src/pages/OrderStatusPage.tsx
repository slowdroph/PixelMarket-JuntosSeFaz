import { Link, useParams } from 'react-router-dom';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { PaymentStatusPanel } from '../components/PaymentStatusPanel';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useOrderStatus } from '../hooks/useOrderStatus';
import { getErrorMessage, isUnavailableError } from '../utilities/errors';
import { formatCurrency } from '../utilities/formatCurrency';
import {
  formatDateTime,
  formatShortReference,
} from '../utilities/formatDate';
import {
  ORDER_STATUS_PRESENTATION,
  PAYMENT_STATUS_PRESENTATION,
} from '../utilities/status';
import {
  PRIMARY_BUTTON_CLASSES,
  SECONDARY_BUTTON_CLASSES,
  SMALL_SECONDARY_BUTTON_CLASSES,
} from '../utilities/styles';

function Breadcrumb() {
  return (
    <nav aria-label="Trilha de navegação" className="text-sm text-ink-soft">
      <Link
        to="/"
        className="rounded-sm font-medium transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
      >
        Catálogo
      </Link>
      <span aria-hidden="true" className="mx-2 text-ink-soft/50">
        /
      </span>
      <span className="text-ink/75" aria-current="page">
        Status do pedido
      </span>
    </nav>
  );
}

function RefreshIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
      aria-hidden="true"
    >
      <path d="M20 11a8 8 0 0 0-14.8-3.9M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.8 3.9M20 20v-4h-4" />
    </svg>
  );
}

function OrderStatusSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Carregando status do pedido…</span>
      <div aria-hidden="true" className="mt-8 space-y-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-3">
            <div className="h-3 w-24 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
            <div className="h-10 w-64 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
            <div className="h-4 w-72 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          </div>
          <div className="flex gap-3">
            <div className="h-7 w-32 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
            <div className="h-10 w-36 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          </div>
        </div>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:gap-10">
          <div className="h-64 animate-pulse rounded-3xl border border-line bg-surface motion-reduce:animate-none" />
          <div className="h-96 animate-pulse rounded-3xl border border-line bg-surface motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

function OrderStatusView({ orderId }: { orderId: string }) {
  const {
    order,
    payments,
    isLoading,
    orderError,
    paymentsError,
    reload,
  } = useOrderStatus(orderId);

  if (isLoading && order === null && orderError === null) {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Breadcrumb />
        <OrderStatusSkeleton />
      </div>
    );
  }

  if (orderError !== null || order === null) {
    const notFound = orderError === null || isUnavailableError(orderError);

    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Breadcrumb />
        <div className="mx-auto mt-10 max-w-3xl">
          <FeedbackPanel
            tone={notFound ? 'empty' : 'error'}
            titleAs="h1"
            title={
              notFound
                ? 'Não encontramos esse pedido.'
                : 'Não foi possível carregar seu pedido.'
            }
            message={
              notFound
                ? 'O link do pedido pode estar incorreto ou o pedido não existe mais. Volte para a loja e continue navegando.'
                : getErrorMessage(
                    orderError,
                    'Algo deu errado ao carregar seu pedido. Tente novamente.',
                  )
            }
            action={
              <>
                {!notFound && (
                  <button
                    type="button"
                    onClick={reload}
                    disabled={isLoading}
                    className={PRIMARY_BUTTON_CLASSES}
                  >
                    {isLoading ? (
                      <>
                        <Spinner />
                        Tentando novamente…
                      </>
                    ) : (
                      'Tentar novamente'
                    )}
                  </button>
                )}
                <Link to="/" className={SECONDARY_BUTTON_CLASSES}>
                  Voltar para a loja
                </Link>
              </>
            }
          />
        </div>
      </div>
    );
  }

  const latestPayment = payments[0] ?? null;
  const previousPayments = payments.slice(1);
  const orderPresentation = ORDER_STATUS_PRESENTATION[order.status];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <Breadcrumb />

      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Status do pedido</p>
          <h1 className="mt-2 font-display text-4xl leading-[1.02] tracking-[-0.02em] text-ink sm:text-5xl">
            Pedido #{formatShortReference(order.id)}
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            Criado em {formatDateTime(order.createdAt)} · Última atualização em{' '}
            {formatDateTime(order.updatedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge
            label={orderPresentation.label}
            tone={orderPresentation.tone}
          />
          <button
            type="button"
            onClick={reload}
            disabled={isLoading}
            aria-busy={isLoading}
            className={SMALL_SECONDARY_BUTTON_CLASSES}
          >
            {isLoading ? (
              <>
                <Spinner />
                Atualizando…
              </>
            ) : (
              <>
                <RefreshIcon />
                Atualizar status
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:gap-10">
        <div className="space-y-6">
          {paymentsError !== null ? (
            <section
              role="alert"
              aria-labelledby="payment-error-heading"
              className="rounded-3xl border border-danger/20 bg-surface p-6 shadow-card sm:p-8"
            >
              <p className="eyebrow">Status do pagamento</p>
              <h2
                id="payment-error-heading"
                className="mt-2 font-display text-3xl leading-tight tracking-[-0.01em] text-ink sm:text-4xl"
              >
                Não foi possível carregar os detalhes do pagamento.
              </h2>
              <p className="mt-3 max-w-xl text-base leading-7 text-ink-soft">
                {getErrorMessage(
                  paymentsError,
                  'Algo deu errado ao carregar os detalhes do pagamento deste pedido.',
                )}
              </p>
              <button
                type="button"
                onClick={reload}
                disabled={isLoading}
                className={`${SECONDARY_BUTTON_CLASSES} mt-6`}
              >
                Tentar novamente
              </button>
            </section>
          ) : (
            <PaymentStatusPanel payment={latestPayment} />
          )}

          {paymentsError === null && previousPayments.length > 0 && (
            <section
              aria-labelledby="payment-attempts-heading"
              className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-7"
            >
              <div className="flex items-center justify-between gap-4">
                <h2
                  id="payment-attempts-heading"
                  className="font-display text-2xl leading-tight tracking-[-0.01em] text-ink"
                >
                  Tentativas anteriores de pagamento
                </h2>
                <span className="rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-semibold text-ink-soft">
                  {previousPayments.length}
                </span>
              </div>
              <ul className="mt-4 divide-y divide-line">
                {previousPayments.map((payment) => {
                  const presentation = PAYMENT_STATUS_PRESENTATION[payment.status];

                  return (
                    <li
                      key={payment.id}
                      className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <StatusBadge
                          label={presentation.label}
                          tone={presentation.tone}
                        />
                        <span className="text-sm font-medium text-ink">
                          {formatCurrency(payment.amount, payment.currency)}
                        </span>
                      </div>
                      <p className="text-xs leading-5 text-ink-soft">
                        Iniciado em {formatDateTime(payment.createdAt)} · Ref.{' '}
                        <span className="font-mono text-ink">
                          {formatShortReference(payment.id)}
                        </span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <aside
          aria-labelledby="order-summary-heading"
          className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-7 lg:sticky lg:top-24"
        >
          <h2
            id="order-summary-heading"
            className="font-display text-2xl leading-tight tracking-[-0.01em] text-ink"
          >
            Resumo do pedido
          </h2>

          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4">
              <dt className="shrink-0 text-ink-soft">Referência do pedido</dt>
              <dd className="break-all text-right font-mono text-xs leading-5 text-ink">
                {order.id}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-soft">Quantidade</dt>
              <dd className="font-medium text-ink">{order.quantity}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-ink-soft">Preço unitário</dt>
              <dd className="font-medium text-ink">
                {formatCurrency(order.unitPrice, order.currency)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-line pt-4">
              <dt className="font-semibold text-ink">Total do pedido</dt>
              <dd className="font-display text-3xl leading-none text-ink">
                {formatCurrency(order.totalAmount, order.currency)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5">
            <span className="text-sm text-ink-soft">Status do pedido</span>
            <StatusBadge
              label={orderPresentation.label}
              tone={orderPresentation.tone}
            />
          </div>

          <p className="mt-5 rounded-2xl bg-paper px-4 py-3 text-xs leading-5 text-ink-soft">
            Para sua privacidade, esta página não exibe o nome nem o e-mail
            informados no checkout.
          </p>

          <div className="mt-6">
            <Link to="/" className={`${PRIMARY_BUTTON_CLASSES} w-full`}>
              Voltar para a loja
            </Link>
          </div>

          <p className="mt-4 text-xs leading-5 text-ink-soft">
            Os status de pagamento são lidos diretamente dos registros do
            PixelMarket e não podem ser alterados nesta página.
          </p>
        </aside>
      </div>
    </div>
  );
}

export function OrderStatusPage() {
  const params = useParams();
  const orderId = params.orderId ?? '';

  return <OrderStatusView key={orderId} orderId={orderId} />;
}
