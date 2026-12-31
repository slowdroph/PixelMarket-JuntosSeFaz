import { Link } from 'react-router-dom';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/ProductGridSkeleton';
import { useProducts } from '../hooks/useProducts';
import { getErrorMessage } from '../utilities/errors';
import { formatCurrency } from '../utilities/formatCurrency';
import {
  PRIMARY_BUTTON_CLASSES,
  SECONDARY_BUTTON_CLASSES,
} from '../utilities/styles';

const STEPS = [
  {
    number: '01',
    title: 'Escolha um produto',
    description:
      'Navegue pela coleção e abra qualquer produto para ver exatamente o que você está adquirindo.',
  },
  {
    number: '02',
    title: 'Finalize a compra em um minuto',
    description:
      'Informe seu nome e e-mail. O servidor confirma o preço e cria o seu pedido.',
  },
  {
    number: '03',
    title: 'Acompanhe o pagamento',
    description:
      'Um pagamento pendente é iniciado para o seu pedido, com uma página dedicada para acompanhar o andamento.',
  },
] as const;

function ArrowDownIcon() {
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
      <path d="M12 5v14M6 13l6 6 6-6" />
    </svg>
  );
}

export function StorefrontPage() {
  const { products, isLoading, error, reload } = useProducts();
  const featuredProduct = products[0] ?? null;
  const showCatalog = !isLoading && error === null;

  return (
    <>
      <section className="relative overflow-hidden border-b border-line/70">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(210,77,43,0.13),transparent_38%),radial-gradient(circle_at_bottom_left,rgba(27,26,23,0.05),transparent_42%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 top-20 hidden size-80 rounded-full border border-accent/15 lg:block"
        />

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16 lg:pb-24 lg:pt-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft backdrop-blur-sm">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
              Produtos digitais selecionados
            </p>

            <h1 className="mt-6 max-w-3xl font-display text-5xl leading-[0.98] tracking-[-0.02em] text-ink text-balance sm:text-6xl lg:text-7xl">
              Ferramentas para o trabalho{' '}
              <em className="italic text-accent">que você ama.</em>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-ink-soft sm:text-lg sm:leading-8">
              Modelos, kits e recursos cuidadosamente criados para
              profissionais criativos, autônomos e equipes independentes.
              Escolha o que precisa, finalize a compra em segundos e acompanhe
              seu pedido em um só lugar.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-4">
              <Link to="/#catalog" className={PRIMARY_BUTTON_CLASSES}>
                Explorar o catálogo
                <ArrowDownIcon />
              </Link>
              <p className="text-sm text-ink-soft">
                Pagamento único · Sem assinatura
              </p>
            </div>
          </div>

          <div className="relative hidden lg:block">
            {isLoading && (
              <div
                aria-hidden="true"
                className="overflow-hidden rounded-[2rem] border border-line bg-surface p-3 shadow-lift"
              >
                <div className="aspect-[4/3] animate-pulse rounded-3xl bg-paper-deep motion-reduce:animate-none" />
                <div className="flex items-center justify-between gap-4 px-3 pb-2 pt-5">
                  <div className="space-y-2.5">
                    <div className="h-3 w-20 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
                    <div className="h-7 w-48 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
                  </div>
                  <div className="h-8 w-20 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
                </div>
              </div>
            )}

            {!isLoading && featuredProduct !== null && (
              <>
                <div
                  aria-hidden="true"
                  className="absolute -inset-4 -rotate-2 rounded-[2.25rem] bg-accent/10"
                />
                <Link
                  to={`/products/${featuredProduct.id}`}
                  className="group relative block overflow-hidden rounded-[2rem] border border-line bg-surface p-3 shadow-lift transition duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-paper motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <div className="overflow-hidden rounded-3xl bg-paper-deep">
                    <img
                      src={featuredProduct.imageUrl}
                      alt={featuredProduct.name}
                      className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  </div>
                  <div className="flex items-end justify-between gap-4 px-3 pb-2 pt-5">
                    <div className="min-w-0">
                      <p className="eyebrow">Destaque · {featuredProduct.category}</p>
                      <p className="mt-2 font-display text-2xl leading-tight tracking-[-0.01em] text-ink">
                        {featuredProduct.name}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-line bg-paper px-3 py-1.5 text-sm font-semibold text-ink">
                      {formatCurrency(
                        featuredProduct.price,
                        featuredProduct.currency,
                      )}
                    </span>
                  </div>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section
        id="catalog"
        aria-labelledby="catalog-heading"
        className="scroll-mt-20 border-b border-line/70 bg-paper py-16 sm:py-20 lg:py-24"
      >
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">O catálogo</p>
              <h2
                id="catalog-heading"
                className="mt-2 font-display text-4xl leading-[1.02] tracking-[-0.02em] text-ink sm:text-5xl"
              >
                Encontre o seu próximo atalho.
              </h2>
            </div>
            {showCatalog && (
              <p className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-soft">
                {products.length} {products.length === 1 ? 'produto' : 'produtos'}
              </p>
            )}
          </div>

          <div className="mt-10">
            {isLoading && <ProductGridSkeleton />}

            {!isLoading && error !== null && (
              <FeedbackPanel
                tone="error"
                title="Não foi possível carregar o catálogo."
                message={getErrorMessage(
                  error,
                  'Algo deu errado ao buscar os produtos. Tente novamente.',
                )}
                action={
                  <button
                    type="button"
                    onClick={reload}
                    className={SECONDARY_BUTTON_CLASSES}
                  >
                    Tentar novamente
                  </button>
                }
              />
            )}

            {showCatalog && products.length === 0 && (
              <FeedbackPanel
                tone="empty"
                title="As prateleiras estão sendo reabastecidas."
                message="Não há produtos disponíveis no momento. Volte em breve para conferir as novidades."
                action={
                  <button
                    type="button"
                    onClick={reload}
                    className={SECONDARY_BUTTON_CLASSES}
                  >
                    Atualizar catálogo
                  </button>
                }
              />
            )}

            {showCatalog && products.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="scroll-mt-20 py-16 sm:py-20 lg:py-24"
      >
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="eyebrow">Como funciona</p>
            <h2
              id="how-it-works-heading"
              className="mt-2 font-display text-4xl leading-[1.02] tracking-[-0.02em] text-ink sm:text-5xl"
            >
              Do primeiro clique à tranquilidade.
            </h2>
          </div>

          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map((step) => (
              <li
                key={step.number}
                className="rounded-3xl border border-line bg-surface/70 p-6 sm:p-7"
              >
                <span className="font-mono text-xs font-semibold tracking-[0.12em] text-accent">
                  {step.number}
                </span>
                <h3 className="mt-4 font-display text-2xl leading-tight tracking-[-0.01em] text-ink">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-ink-soft">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
