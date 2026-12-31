import { Link, useParams } from 'react-router-dom';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { useProduct } from '../hooks/useProduct';
import { getErrorMessage, isUnavailableError } from '../utilities/errors';
import { formatCurrency } from '../utilities/formatCurrency';
import {
  PRIMARY_BUTTON_CLASSES,
  SECONDARY_BUTTON_CLASSES,
  TEXT_LINK_CLASSES,
} from '../utilities/styles';

function ArrowRightIcon() {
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
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function Breadcrumb({ current }: { current: string }) {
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
        {current}
      </span>
    </nav>
  );
}

function ProductDetailSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Carregando detalhes do produto…</span>
      <div
        aria-hidden="true"
        className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14"
      >
        <div className="aspect-[4/3] animate-pulse rounded-[2rem] border border-line bg-paper-deep motion-reduce:animate-none" />
        <div className="space-y-5 py-3 lg:py-6">
          <div className="h-3 w-28 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          <div className="h-12 w-full animate-pulse rounded-2xl bg-paper-deep motion-reduce:animate-none" />
          <div className="h-12 w-3/4 animate-pulse rounded-2xl bg-paper-deep motion-reduce:animate-none" />
          <div className="space-y-3 pt-3">
            <div className="h-4 w-full animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
            <div className="h-4 w-full animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
            <div className="h-4 w-2/3 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          </div>
          <div className="h-10 w-32 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          <div className="flex flex-wrap gap-3 pt-3">
            <div className="h-12 w-52 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
            <div className="h-12 w-36 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductDetailView({ productId }: { productId: string }) {
  const { product, isLoading, error, reload } = useProduct(productId);

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Breadcrumb current="Produto" />
        <div className="mt-8">
          <ProductDetailSkeleton />
        </div>
      </div>
    );
  }

  if (error !== null) {
    const unavailable = isUnavailableError(error);

    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Breadcrumb current="Produto" />
        <div className="mx-auto mt-10 max-w-3xl">
          <FeedbackPanel
            tone={unavailable ? 'empty' : 'error'}
            titleAs="h1"
            title={
              unavailable
                ? 'Este produto não está disponível.'
                : 'Não foi possível carregar este produto.'
            }
            message={
              unavailable
                ? 'Ele pode ter sido removido ou o link pode estar incorreto. Explore o catálogo para encontrar outra opção.'
                : getErrorMessage(
                    error,
                    'Algo deu errado ao buscar este produto. Tente novamente.',
                  )
            }
            action={
              <>
                {!unavailable && (
                  <button
                    type="button"
                    onClick={reload}
                    className={PRIMARY_BUTTON_CLASSES}
                  >
                    Tentar novamente
                  </button>
                )}
                <Link to="/" className={SECONDARY_BUTTON_CLASSES}>
                  Voltar ao catálogo
                </Link>
              </>
            }
          />
        </div>
      </div>
    );
  }

  if (product === null || !product.isActive) {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Breadcrumb current="Produto" />
        <div className="mx-auto mt-10 max-w-3xl">
          <FeedbackPanel
            tone="empty"
            titleAs="h1"
            title="Este produto não está disponível."
            message="Ele pode ter sido removido ou o link pode estar incorreto. Explore o catálogo para encontrar outra opção."
            action={
              <Link to="/" className={SECONDARY_BUTTON_CLASSES}>
                Voltar ao catálogo
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <Breadcrumb current={product.name} />

      <article className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <div className="self-start overflow-hidden rounded-[2rem] border border-line bg-paper-deep shadow-card">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="aspect-[4/3] w-full object-cover"
          />
        </div>

        <div className="flex flex-col justify-center py-1 lg:py-6">
          <p className="eyebrow">{product.category}</p>
          <h1 className="mt-4 font-display text-4xl leading-[1.02] tracking-[-0.02em] text-ink text-balance sm:text-5xl lg:text-6xl">
            {product.name}
          </h1>
          <p className="mt-6 text-base leading-8 text-ink-soft sm:text-lg">
            {product.description}
          </p>

          <div className="mt-8 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-4xl leading-none tracking-[-0.01em] text-ink">
              {formatCurrency(product.price, product.currency)}
            </span>
            <span className="text-sm text-ink-soft">pagamento único</span>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to={`/checkout/${product.id}`}
              className={PRIMARY_BUTTON_CLASSES}
            >
              Continuar para a finalização da compra
              <ArrowRightIcon />
            </Link>
            <Link to="/" className={SECONDARY_BUTTON_CLASSES}>
              Voltar ao catálogo
            </Link>
          </div>

          <dl className="mt-10 grid gap-5 border-t border-line pt-6 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
                Formato
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-ink">
                Produto digital
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
                Preço
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-ink">
                Confirmado pelo servidor
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
                Pagamento
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-ink">
                Acompanhado on-line
              </dd>
            </div>
          </dl>

          <p className="mt-6 text-xs leading-5 text-ink-soft">
            O preço exibido é definido pelo PixelMarket e confirmado pelo
            servidor quando o seu pedido é criado.
          </p>

          <div className="mt-8">
            <Link to="/#catalog" className={TEXT_LINK_CLASSES}>
              Ver mais produtos
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}

export function ProductDetailPage() {
  const params = useParams();
  const productId = params.id ?? '';

  return <ProductDetailView key={productId} productId={productId} />;
}
