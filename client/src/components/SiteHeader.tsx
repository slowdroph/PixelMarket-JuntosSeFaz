import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark';

export function SiteHeader() {
  const navLinkClasses =
    'rounded-full px-3 py-2 text-sm font-medium text-ink-soft transition hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper';

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
        >
          <BrandMark />
          <span className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink">
            PixelMarket
          </span>
        </Link>

        <nav aria-label="Principal" className="flex items-center gap-1 sm:gap-1.5">
          <Link to="/#catalog" className={navLinkClasses}>
            Catálogo
          </Link>
          <Link
            to="/#how-it-works"
            className={`hidden sm:inline-flex ${navLinkClasses}`}
          >
            Como funciona
          </Link>
        </nav>
      </div>
    </header>
  );
}
