import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

export function SiteLayout() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash.length > 0) {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));

      if (target !== null && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ block: 'start' });
        return;
      }
    }

    document.documentElement.scrollTop = 0;
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <a
        href="#conteudo-principal"
        className="sr-only rounded-sm bg-ink px-4 py-2 text-sm font-semibold text-paper focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        Pular para o conteúdo principal
      </a>
      <SiteHeader />
      <main id="conteudo-principal" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
