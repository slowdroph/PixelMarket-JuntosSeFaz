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

  it('shows the staging provider, explicit simulation labels and non-payable PIX instructions', async () => {
    const stagingCode =
      'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef';

    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('pending', {
            provider: 'juntos-se-faz',
            providerTransactionId: 'payments_0123456789abcdef',
            providerEnvironment: 'staging',
            simulated: true,
            instructions: {
              method: 'pix',
              code: stagingCode,
              payable: false,
            },
          }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Awaiting payment' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Juntos Se Faz')).toBeInTheDocument();
    expect(screen.getByText('Staging (simulated)')).toBeInTheDocument();
    expect(
      screen.getByText(/Staging environment — simulated payment/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/not a real payment confirmation/i)).toBeInTheDocument();
    expect(
      screen.getByText(/cannot be paid or transfer real money/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'PIX instructions' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Simulated PIX code — not payable'),
    ).toBeInTheDocument();
    expect(screen.getByText(stagingCode)).toBeInTheDocument();
    expect(
      screen.getByText(/It cannot be paid and cannot transfer real money/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^PIX code$/)).not.toBeInTheDocument();
  });

  it('shows mock provider labels and makes clear that no gateway was contacted', async () => {
    createStatusApi({
      paymentsResponse: () => apiSuccess([makePayment('pending')]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Awaiting payment' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Mock provider')).toBeInTheDocument();
    expect(screen.getByText('Mock (local simulation)')).toBeInTheDocument();
    expect(
      screen.getByText(/Mock environment — local simulation/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/no payment gateway was contacted/i)).toBeInTheDocument();
    expect(
      screen.getByText(`MOCK_PIX_NOT_PAYABLE_${PAYMENT_ID}`),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Simulated PIX code — not payable'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^PIX code$/)).not.toBeInTheDocument();
  });

  it('handles a pending payment without PIX instructions gracefully', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([makePayment('pending', { instructions: null })]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Awaiting payment' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'PIX instructions' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'No PIX instructions are available for this payment attempt.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Simulated PIX code — not payable'),
    ).not.toBeInTheDocument();
  });

  it('does not show PIX instructions for a failed staging payment and keeps the simulation notice', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('failed', {
            provider: 'juntos-se-faz',
            providerTransactionId: null,
            providerEnvironment: 'staging',
            simulated: true,
            instructions: null,
          }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Payment failed' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Juntos Se Faz')).toBeInTheDocument();
    expect(screen.getByText('Staging (simulated)')).toBeInTheDocument();
    expect(
      screen.getByText(/This simulated payment did not go through/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Staging environment — simulated payment/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 3, name: 'PIX instructions' }),
    ).not.toBeInTheDocument();
  });

  it('never presents a simulated approval as a real payment confirmation', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('approved', {
            provider: 'juntos-se-faz',
            providerTransactionId: 'payments_0123456789abcdef',
            providerEnvironment: 'staging',
            simulated: true,
            instructions: null,
          }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Payment approved' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The simulated provider reports this payment has been approved in a test environment/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/This is not a real payment confirmation/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('heading', { level: 3, name: 'PIX instructions' }),
    ).not.toBeInTheDocument();
  });

  it('renders legacy manual payments without simulation labels', async () => {
    createStatusApi({
      paymentsResponse: () =>
        apiSuccess([
          makePayment('pending', {
            provider: 'manual',
            providerTransactionId: null,
            providerEnvironment: null,
            simulated: false,
            instructions: null,
          }),
        ]),
    });

    renderApp([ORDER_ROUTE]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Awaiting payment' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Manual payment')).toBeInTheDocument();
    expect(screen.getByText('Not recorded')).toBeInTheDocument();
    expect(
      screen.queryByRole('note', { name: 'Simulation notice' }),
    ).not.toBeInTheDocument();
  });
});
