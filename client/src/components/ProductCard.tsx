import { Link } from 'react-router-dom';
import type { Product } from '../types/product';
import { formatCurrency } from '../utilities/formatCurrency';

function ArrowUpRightIcon() {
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
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-card transition duration-300 hover:-translate-y-1 hover:border-ink/15 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-paper-deep">
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition duration-500 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        <span className="absolute left-4 top-4 max-w-[calc(100%-2rem)] truncate rounded-full border border-white/40 bg-surface/90 px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink/80 backdrop-blur-sm">
          {product.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-display text-[1.75rem] leading-[1.08] tracking-[-0.01em] text-ink">
          {product.name}
        </h3>
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-ink-soft">
          {product.description}
        </p>

        <div className="mt-auto flex items-center justify-between gap-4 pt-7">
          <span className="text-base font-semibold tracking-[-0.01em] text-ink">
            {formatCurrency(product.price, product.currency)}
          </span>
          <span
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent transition group-hover:gap-2.5 motion-reduce:transition-none"
            aria-hidden="true"
          >
            Ver detalhes
            <ArrowUpRightIcon />
          </span>
        </div>
      </div>
    </Link>
  );
}
