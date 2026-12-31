import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../services/apiClient';
import { makeProduct, PRODUCT_ID, SECOND_PRODUCT_ID } from '../test/fixtures';
import { apiSuccess, MockApi } from '../test/http';
import { renderPage } from '../test/render';
import { StorefrontPage } from './StorefrontPage';

describe('StorefrontPage', () => {
  it('shows a loading state and renders products returned by the API', async () => {
    const api = new MockApi((request) => {
      expect(request.method).toBe('GET');
      expect(new URL(request.url).pathname).toBe('/api/products');

      return apiSuccess([
        makeProduct(),
        makeProduct({
          id: SECOND_PRODUCT_ID,
          name: 'Pixel Icon Set',
          slug: 'pixel-icon-set',
          description:
            'A crisp set of 240 interface icons in SVG and PNG formats.',
          price: 3900,
          currency: 'USD',
          imageUrl: 'https://example.com/pixel-icon-set.jpg',
          category: 'Design Assets',
        }),
      ]);
    });

    renderPage(<StorefrontPage />);

    expect(screen.getByText('Carregando produtos…')).toBeInTheDocument();

    const firstTitle = await screen.findByRole('heading', {
      level: 3,
      name: 'Creator UI Kit',
    });
    const firstCard = firstTitle.closest('a');

    expect(firstCard).not.toBeNull();
    if (firstCard !== null) {
      expect(firstCard).toHaveAttribute('href', `/products/${PRODUCT_ID}`);
      expect(
        within(firstCard).getByRole('img', { name: 'Creator UI Kit' }),
      ).toBeInTheDocument();
      expect(
        within(firstCard).getByText(/A complete Figma library/),
      ).toBeInTheDocument();
      expect(within(firstCard).getByText('US$ 49,00')).toBeInTheDocument();
    }

    const secondTitle = screen.getByRole('heading', {
      level: 3,
      name: 'Pixel Icon Set',
    });
    const secondCard = secondTitle.closest('a');

    expect(secondCard).not.toBeNull();
    if (secondCard !== null) {
      expect(secondCard).toHaveAttribute(
        'href',
        `/products/${SECOND_PRODUCT_ID}`,
      );
      expect(within(secondCard).getByText('US$ 39,00')).toBeInTheDocument();
      expect(within(secondCard).getByText('Design Assets')).toBeInTheDocument();
    }

    expect(screen.getByText('2 produtos')).toBeInTheDocument();
    expect(api.requests).toHaveLength(1);
    expect(api.requests[0]?.url).toBe(`${API_BASE_URL}/api/products`);
  });

  it('shows an empty state when no active products are available and can refresh', async () => {
    let requestCount = 0;
    const api = new MockApi(() => {
      requestCount += 1;
      return apiSuccess(requestCount === 1 ? [] : [makeProduct()]);
    });
    const user = userEvent.setup();

    renderPage(<StorefrontPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'As prateleiras estão sendo reabastecidas.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('0 produtos')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Atualizar catálogo' }));

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Creator UI Kit' }),
    ).toBeInTheDocument();
    expect(api.requests).toHaveLength(2);
  });

  it('shows an error state when products fail to load and retries on request', async () => {
    let requestCount = 0;
    new MockApi(() => {
      requestCount += 1;

      if (requestCount === 1) {
        throw new TypeError('Failed to fetch');
      }

      return apiSuccess([makeProduct()]);
    });
    const user = userEvent.setup();

    renderPage(<StorefrontPage />);

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent(/Não foi possível carregar o catálogo/i);
    expect(alert).toHaveTextContent(
      'Não foi possível acessar o PixelMarket. Verifique sua conexão e tente novamente.',
    );
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Creator UI Kit' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Creator UI Kit' }),
    ).toBeInTheDocument();
    expect(requestCount).toBe(2);
  });
});
