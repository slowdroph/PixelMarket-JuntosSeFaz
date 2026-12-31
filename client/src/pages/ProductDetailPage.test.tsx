import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../services/apiClient';
import { makeProduct, PRODUCT_ID } from '../test/fixtures';
import { apiFailure, apiSuccess, MockApi } from '../test/http';
import { renderPage } from '../test/render';
import { ProductDetailPage } from './ProductDetailPage';

const PRODUCT_ROUTE = `/products/${PRODUCT_ID}`;

describe('ProductDetailPage', () => {
  it('loads and displays product information with a purchase action', async () => {
    const product = makeProduct();
    const api = new MockApi((request) => {
      expect(request.method).toBe('GET');
      expect(new URL(request.url).pathname).toBe(`/api/products/${PRODUCT_ID}`);

      return apiSuccess(product);
    });

    renderPage(<ProductDetailPage />, {
      route: PRODUCT_ROUTE,
      path: '/products/:id',
    });

    expect(screen.getByText('Carregando detalhes do produto…')).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', { level: 1, name: product.name }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: product.name })).toBeInTheDocument();
    expect(screen.getByText(product.description)).toBeInTheDocument();
    expect(screen.getByText(product.category)).toBeInTheDocument();
    expect(screen.getByText('US$ 49,00')).toBeInTheDocument();

    const checkoutLink = screen.getByRole('link', {
      name: /Continuar para a finalização da compra/i,
    });

    expect(checkoutLink).toHaveAttribute('href', `/checkout/${PRODUCT_ID}`);
    expect(api.requests).toHaveLength(1);
    expect(api.requests[0]?.url).toBe(
      `${API_BASE_URL}/api/products/${PRODUCT_ID}`,
    );
  });

  it.each([
    [404, 'PRODUCT_NOT_FOUND', 'Product not found.'],
    [400, 'VALIDATION_ERROR', 'Request validation failed.'],
  ])(
    'handles unavailable products returned with status %i',
    async (status, code, message) => {
      new MockApi(() => apiFailure(status, code, message));

      renderPage(<ProductDetailPage />, {
        route: '/products/not-a-real-product',
        path: '/products/:id',
      });

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: /Este produto não está disponível/i,
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Ele pode ter sido removido ou o link pode estar incorreto/i),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Voltar ao catálogo' }),
      ).toHaveAttribute('href', '/');
      expect(
        screen.queryByRole('link', { name: /Continuar para a finalização da compra/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Tentar novamente' }),
      ).not.toBeInTheDocument();
    },
  );

  it('shows a network error and reloads product details on retry', async () => {
    let requestCount = 0;
    new MockApi(() => {
      requestCount += 1;

      if (requestCount === 1) {
        throw new TypeError('Failed to fetch');
      }

      return apiSuccess(makeProduct());
    });
    const user = userEvent.setup();

    renderPage(<ProductDetailPage />, {
      route: PRODUCT_ROUTE,
      path: '/products/:id',
    });

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent(/Não foi possível carregar este produto/i);
    expect(alert).toHaveTextContent(
      'Não foi possível acessar o PixelMarket. Verifique sua conexão e tente novamente.',
    );

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Creator UI Kit' }),
    ).toBeInTheDocument();
    expect(requestCount).toBe(2);
  });
});
