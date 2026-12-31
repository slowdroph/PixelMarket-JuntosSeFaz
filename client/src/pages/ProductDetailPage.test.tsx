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

    expect(screen.getByText('Loading product details…')).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', { level: 1, name: product.name }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: product.name })).toBeInTheDocument();
    expect(screen.getByText(product.description)).toBeInTheDocument();
    expect(screen.getByText(product.category)).toBeInTheDocument();
    expect(screen.getByText('$49.00')).toBeInTheDocument();

    const checkoutLink = screen.getByRole('link', {
      name: /Continue to checkout/i,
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
          name: /This product isn.t available/i,
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/It may have been removed, or the link may be incorrect/i),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Back to catalog' }),
      ).toHaveAttribute('href', '/');
      expect(
        screen.queryByRole('link', { name: /Continue to checkout/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Try again' }),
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

    expect(alert).toHaveTextContent(/We couldn.t load this product/i);
    expect(alert).toHaveTextContent(
      'Unable to reach PixelMarket. Check your connection and try again.',
    );

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Creator UI Kit' }),
    ).toBeInTheDocument();
    expect(requestCount).toBe(2);
  });
});
