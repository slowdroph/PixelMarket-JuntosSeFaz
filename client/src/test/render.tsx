import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import App from '../App';

interface PageRenderOptions {
  route?: string;
  path?: string;
}

export function renderPage(
  ui: ReactElement,
  options: PageRenderOptions = {},
): RenderResult {
  const { route = '/', path = '/' } = options;

  return render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path={path} element={ui} />
      </Routes>
    </MemoryRouter>,
  );
}

export function renderApp(initialEntries: string[] = ['/']): RenderResult {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <App />
    </MemoryRouter>,
  );
}
