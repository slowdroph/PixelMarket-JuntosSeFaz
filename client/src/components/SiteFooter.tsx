import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark';

export function SiteFooter() {
  const linkClasses =
    'rounded-sm text-sm font-medium text-ink-soft transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper';

  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="text-sm font-semibold tracking-[-0.01em] text-ink">
              PixelMarket
            </p>
            <p className="mt-0.5 text-sm text-ink-soft">
              Produtos digitais para um trabalho com foco.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:items-end">
          <nav aria-label="Rodapé" className="flex items-center gap-5">
            <Link to="/#catalog" className={linkClasses}>
              Catálogo
            </Link>
            <Link to="/#how-it-works" className={linkClasses}>
              Como funciona
            </Link>
          </nav>
          <p className="text-xs text-ink-soft">
            © {new Date().getFullYear()} PixelMarket. Todos os direitos
            reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}
