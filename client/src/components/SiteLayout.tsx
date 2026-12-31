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
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
