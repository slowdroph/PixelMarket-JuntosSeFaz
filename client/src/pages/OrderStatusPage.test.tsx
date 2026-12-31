import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  makePayment,
  makePublicOrder,
  ORDER_ID,
  PAYMENT_ID,
  SECOND_PAYMENT_ID,
} from '../test/fixtures';
import { apiFailure, apiSuccess, MockApi } from '../test/http';
import { renderApp } from '../test/render';
import type { PaymentStatus } from '../types/payment';

interface StatusApiOptions {
  orderResponse?: () => Response | Promise<Response>;
  paymentsResponse?: () => Response | Promise<Response>;
}

function createStatusApi(options: StatusApiOptions = {}): MockApi {
  return new MockApi((request) => {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === `/api/orders/${ORDER_ID}`) {
      return options.orderResponse
        ? options.orderResponse()
        : apiSuccess(makePublicOrder());
    }

    if (request.method === 'GET' && url.pathname === '/api/payments') {
      if (url.searchParams.get('orderId') !== ORDER_ID) {
        return apiFailure(400, 'VALIDATION_ERROR', 'Request validation failed.');
      }

      return options.paymentsResponse
        ? options.paymentsResponse()
        : apiSuccess([makePayment()]);
    }

    return apiFailure(
      404,
      'ROUTE_NOT_FOUND',
      `Unexpected request: ${request.method} ${request.url}`,
    );
  });
}

const ORDER_ROUTE = `/orders/${ORDER_ID}`;

const PAYMENT_STATUS_CASES: ReadonlyArray<
  readonly [PaymentStatus, string, RegExp]
> = [
  ['pending', 'Awaiting payment', /waiting to be processed/i],
  ['processing', 'Payment processing', /being processed/i],
  ['approved', 'Payment approved', /has been approved/i],
  ['rejected', 'Payment rejected', /was rejected/i],
  ['cancelled', 'Payment cancelled', /was cancelled/i],
  ['failed', 'Payment failed', /did not go through/i],
];

describe('OrderStatusPage', () => {
  it.each(PAYMENT_STATUS_CASES)(
    'renders the %s payment status reported by the API',
    async (status, label, descriptionPattern) => {
      createStatusApi({
        paymentsResponse: () =>
          apiSuccess([makePayment(status, { amount: 4900 })]),
      });

      renderApp([ORDER_ROUTE]);

      expect(screen.getByText('Loading order status…')).toBeInTheDocument();

      expect(
        await screen.findByRole('heading', { level: 2, name: label }),
      ).toBeInTheDocument();
      expect(screen.getByText(descriptionPattern)).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Refresh status/i }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', {
          name: /approve|reject|cancel|mark as paid|change status/i,
        }),
      ).not.toBeInTheDocument();
    },
  );

  it('does not display customer contact fields even if present in a response', async () => {
    createStatusApi({
      orderResponse: () =>
        apiSuccess({
          ...makePublicOrder(),
          customerName: 'Ada Lovelace',
          customerEmail: 'ada@example.com',
        }),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Awaiting payment' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
    expect(
      screen.getByText(/doesn.t show the customer name or email/i),
    ).toBeInTheDocument();
  });

  it('shows a not-started payment state when the order has no payments yet', async () => {
    createStatusApi({
      paymentsResponse: () => apiSuccess([]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Not started' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No payment has been started for this order yet/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Payment reference')).not.toBeInTheDocument();
  });

  it('shows earlier payment attempts from the API alongside the latest status', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('pending', { id: SECOND_PAYMENT_ID }),
          makePayment('failed', { id: PAYMENT_ID }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Awaiting payment' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Earlier payment attempts' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Payment failed')).toBeInTheDocument();
  });

  it('keeps order details visible when payment details fail to load', async () => {
    createStatusApi({
      orderResponse: () => apiSuccess(makePublicOrder({ totalAmount: 5200 })),
      paymentsResponse: () =>
        apiFailure(500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred.'),
    });

    renderApp([ORDER_ROUTE]);

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent(/We couldn.t load payment details/i);
    expect(alert).toHaveTextContent('An unexpected error occurred.');
    expect(
      screen.getByRole('heading', { level: 1, name: /Order #/i }),
    ).toBeInTheDocument();

    const summary = screen.getByRole('complementary', {
      name: 'Order summary',
    });

    expect(within(summary).getAllByText('$52.00').length).toBeGreaterThan(0);
    expect(
      within(alert).getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument();
  });

  it('handles a missing order with a return path to the storefront', async () => {
    const api = createStatusApi({
      orderResponse: () =>
        apiFailure(404, 'ORDER_NOT_FOUND', 'Order not found.'),
      paymentsResponse: () => apiSuccess([]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /We couldn.t find that order/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to storefront' }),
    ).toHaveAttribute('href', '/');
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument();
    expect(api.requests).toHaveLength(2);
  });

  it('handles network failures and recovers on retry', async () => {
    let orderAttempts = 0;
    let paymentAttempts = 0;
    createStatusApi({
      orderResponse: () => {
        orderAttempts += 1;

        if (orderAttempts === 1) {
          throw new TypeError('Failed to fetch');
        }

        return apiSuccess(makePublicOrder());
      },
      paymentsResponse: () => {
        paymentAttempts += 1;

        if (paymentAttempts === 1) {
          throw new TypeError('Failed to fetch');
        }

        return apiSuccess([makePayment('processing')]);
      },
    });
    const user = userEvent.setup();

    renderApp([ORDER_ROUTE]);

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent(/We couldn.t load your order/i);
    expect(alert).toHaveTextContent(
      'Unable to reach PixelMarket. Check your connection and try again.',
    );

    await user.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Payment processing',
      }),
    ).toBeInTheDocument();
    expect(orderAttempts).toBe(2);
    expect(paymentAttempts).toBe(2);
  });

  it('refreshes order and payment status from the API on request', async () => {
    let paymentRequests = 0;
    createStatusApi({
      paymentsResponse: () => {
        paymentRequests += 1;
        return apiSuccess([
          makePayment(paymentRequests === 1 ? 'pending' : 'approved'),
        ]);
      },
    });
    const user = userEvent.setup();

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Awaiting payment' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Refresh status/i }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Payment approved' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/has been approved/i)).toBeInTheDocument();
    expect(paymentRequests).toBe(2);
  });
});
