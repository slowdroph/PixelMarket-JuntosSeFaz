import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../services/apiClient';
import {
  makeOrder,
  makePayment,
  makeProduct,
  makePublicOrder,
  ORDER_ID,
  PRODUCT_ID,
} from '../test/fixtures';
import {
  apiFailure,
  apiSuccess,
  createDeferred,
  MockApi,
  type RecordedRequest,
} from '../test/http';
import { renderApp } from '../test/render';
import type { Order, PublicOrder } from '../types/order';
import type { Payment } from '../types/payment';
import type { Product } from '../types/product';

interface CheckoutApiOptions {
  product?: Product;
  order?: Order;
  publicOrder?: PublicOrder;
  payment?: Payment;
  payments?: Payment[];
  onOrder?: (request: RecordedRequest) => Response | Promise<Response>;
  onPayment?: (
    request: RecordedRequest,
    attempt: number,
  ) => Response | Promise<Response>;
}

function createCheckoutApi(options: CheckoutApiOptions = {}): MockApi {
  const product = options.product ?? makeProduct();
  const order = options.order ?? makeOrder();
  const publicOrder = options.publicOrder ?? makePublicOrder();
  const payment = options.payment ?? makePayment();
  const payments = options.payments ?? [payment];
  let paymentAttempts = 0;

  return new MockApi((request) => {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'GET' && path === `/api/products/${PRODUCT_ID}`) {
      return apiSuccess(product);
    }

    if (request.method === 'POST' && path === '/api/orders') {
      return options.onOrder
        ? options.onOrder(request)
        : apiSuccess(order, 201);
    }

    if (request.method === 'POST' && path === '/api/payments') {
      paymentAttempts += 1;

      return options.onPayment
        ? options.onPayment(request, paymentAttempts)
        : apiSuccess(payment, 201);
    }

    if (request.method === 'GET' && path === `/api/orders/${ORDER_ID}`) {
      return apiSuccess(publicOrder);
    }

    if (request.method === 'GET' && path === '/api/payments') {
      if (url.searchParams.get('orderId') !== ORDER_ID) {
        return apiFailure(400, 'VALIDATION_ERROR', 'Request validation failed.');
      }

      return apiSuccess(payments);
    }

    return apiFailure(
      404,
      'ROUTE_NOT_FOUND',
      `Unexpected request: ${request.method} ${request.url}`,
    );
  });
}

async function fillCheckoutForm(
  user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
  await user.type(await screen.findByLabelText('Full name'), 'Ada Lovelace');
  await user.type(
    screen.getByLabelText('Email address'),
    'ada@example.com',
  );
}

function postRequests(
  api: MockApi,
  pathname: '/api/orders' | '/api/payments',
): RecordedRequest[] {
  return api.requests.filter(
    (request) =>
      request.method === 'POST' && new URL(request.url).pathname === pathname,
  );
}

describe('CheckoutPage', () => {
  it('validates customer name and email before sending any order request', async () => {
    const api = createCheckoutApi();
    const user = userEvent.setup();

    renderApp([`/checkout/${PRODUCT_ID}`]);

    const nameInput = await screen.findByLabelText('Full name');
    const emailInput = screen.getByLabelText('Email address');
    const submitButton = screen.getByRole('button', {
      name: 'Place order and start payment',
    });

    await user.click(submitButton);

    expect(postRequests(api, '/api/orders')).toHaveLength(0);
    expect(api.requests).toHaveLength(1);
    expect(screen.getByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput).toHaveAccessibleDescription('Enter your full name.');
    expect(nameInput).toHaveFocus();

    await user.type(nameInput, 'A');
    await user.type(emailInput, 'not-an-email');

    expect(
      screen.getByText('Your name must be at least 2 characters.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Enter a valid email address, like name@example.com.'),
    ).toBeInTheDocument();

    await user.click(submitButton);

    expect(postRequests(api, '/api/orders')).toHaveLength(0);
    expect(postRequests(api, '/api/payments')).toHaveLength(0);
    expect(api.requests).toHaveLength(1);
  });

  it('creates an order without client pricing fields, starts payment and shows the API status', async () => {
    const product = makeProduct();
    const createdOrder = makeOrder({ unitPrice: 5200, totalAmount: 5200 });
    const publicOrder = makePublicOrder({ unitPrice: 5200, totalAmount: 5200 });
    const payment = makePayment('pending', { amount: 5200 });
    const api = createCheckoutApi({
      product,
      order: createdOrder,
      publicOrder,
      payment,
    });
    const user = userEvent.setup();

    renderApp([`/checkout/${PRODUCT_ID}`]);
    await fillCheckoutForm(user);

    const summary = screen.getByRole('complementary', {
      name: 'Order summary',
    });

    expect(within(summary).getAllByText('$49.00').length).toBeGreaterThan(0);

    await user.click(
      screen.getByRole('button', {
        name: 'Place order and start payment',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: /Order #/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Awaiting payment' }),
    ).toBeInTheDocument();

    const orderPosts = postRequests(api, '/api/orders');
    const paymentPosts = postRequests(api, '/api/payments');

    expect(orderPosts).toHaveLength(1);
    expect(orderPosts[0]).toEqual({
      url: `${API_BASE_URL}/api/orders`,
      method: 'POST',
      body: {
        customerName: 'Ada Lovelace',
        customerEmail: 'ada@example.com',
        productId: PRODUCT_ID,
        quantity: 1,
      },
    });
    expect(paymentPosts).toHaveLength(1);
    expect(paymentPosts[0]).toEqual({
      url: `${API_BASE_URL}/api/payments`,
      method: 'POST',
      body: { orderId: ORDER_ID },
    });

    expect(
      api.requests.some((request) => request.url === `${API_BASE_URL}/api/orders/${ORDER_ID}`),
    ).toBe(true);
    expect(
      api.requests.some(
        (request) =>
          request.url === `${API_BASE_URL}/api/payments?orderId=${ORDER_ID}`,
      ),
    ).toBe(true);

    const statusSummary = screen.getByRole('complementary', {
      name: 'Order summary',
    });

    expect(
      within(statusSummary).getAllByText('$52.00').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: 'Back to storefront' }),
    ).toHaveAttribute('href', '/');
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
  });

  it('prevents duplicate order submissions while the first order request is in flight', async () => {
    const orderDeferred = createDeferred<Response>();
    const api = createCheckoutApi({
      onOrder: () => orderDeferred.promise,
    });
    const user = userEvent.setup();

    renderApp([`/checkout/${PRODUCT_ID}`]);
    await fillCheckoutForm(user);

    const form = screen.getByLabelText('Full name').closest('form');

    expect(form).not.toBeNull();
    if (form === null) {
      throw new Error('Expected the checkout form to be rendered.');
    }

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(
      screen.getByRole('button', { name: /Creating your order/i }),
    ).toBeDisabled();
    expect(postRequests(api, '/api/orders')).toHaveLength(1);

    orderDeferred.resolve(apiSuccess(makeOrder(), 201));

    expect(
      await screen.findByRole('heading', { name: /Order #/i }),
    ).toBeInTheDocument();
    expect(postRequests(api, '/api/orders')).toHaveLength(1);
    expect(postRequests(api, '/api/payments')).toHaveLength(1);
  });

  it('keeps checkout context when order creation fails and allows retrying', async () => {
    let orderAttempts = 0;
    const api = createCheckoutApi({
      onOrder: () => {
        orderAttempts += 1;

        if (orderAttempts === 1) {
          return apiFailure(
            409,
            'PRODUCT_INACTIVE',
            'Product is not available for purchase.',
          );
        }

        return apiSuccess(makeOrder(), 201);
      },
    });
    const user = userEvent.setup();

    renderApp([`/checkout/${PRODUCT_ID}`]);
    await fillCheckoutForm(user);

    await user.click(
      screen.getByRole('button', {
        name: 'Place order and start payment',
      }),
    );

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent(/We couldn.t place your order/i);
    expect(alert).toHaveTextContent('Product is not available for purchase.');
    expect(screen.getByLabelText('Full name')).toHaveValue('Ada Lovelace');
    expect(screen.getByLabelText('Email address')).toHaveValue(
      'ada@example.com',
    );

    const summary = screen.getByRole('complementary', {
      name: 'Order summary',
    });

    expect(
      within(summary).getByRole('heading', { name: 'Creator UI Kit' }),
    ).toBeInTheDocument();
    expect(postRequests(api, '/api/orders')).toHaveLength(1);
    expect(postRequests(api, '/api/payments')).toHaveLength(0);

    const retryButton = screen.getByRole('button', {
      name: 'Place order and start payment',
    });

    expect(retryButton).toBeEnabled();

    await user.click(retryButton);

    expect(
      await screen.findByRole('heading', { name: 'Awaiting payment' }),
    ).toBeInTheDocument();
    expect(postRequests(api, '/api/orders')).toHaveLength(2);
    expect(postRequests(api, '/api/payments')).toHaveLength(1);
  });

  it('preserves the API-created order when payment initiation fails and retries only payment', async () => {
    const product = makeProduct({ price: 4900 });
    const createdOrder = makeOrder({ unitPrice: 5200, totalAmount: 5200 });
    const publicOrder = makePublicOrder({ unitPrice: 5200, totalAmount: 5200 });
    const finalPayment = makePayment('pending', { amount: 5200 });
    const api = createCheckoutApi({
      product,
      order: createdOrder,
      publicOrder,
      payment: finalPayment,
      onPayment: (_request, attempt) => {
        if (attempt === 1) {
          throw new TypeError('Failed to fetch');
        }

        return apiSuccess(finalPayment, 201);
      },
    });
    const user = userEvent.setup();

    renderApp([`/checkout/${PRODUCT_ID}`]);
    await fillCheckoutForm(user);

    const previewSummary = screen.getByRole('complementary', {
      name: 'Order summary',
    });

    expect(
      within(previewSummary).getAllByText('$49.00').length,
    ).toBeGreaterThan(0);

    await user.click(
      screen.getByRole('button', {
        name: 'Place order and start payment',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Your order is in.' }),
    ).toBeInTheDocument();

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('Payment not started');
    expect(alert).toHaveTextContent(
      'Your order was created, but the payment could not be started. Check your connection and try again.',
    );
    expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument();
    expect(screen.getByText(createdOrder.id)).toBeInTheDocument();

    const summary = screen.getByRole('complementary', {
      name: 'Order summary',
    });

    expect(within(summary).getAllByText('$52.00').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Try payment again' })).toBeEnabled();
    expect(postRequests(api, '/api/orders')).toHaveLength(1);
    expect(postRequests(api, '/api/payments')).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Try payment again' }));

    expect(
      await screen.findByRole('heading', { name: 'Awaiting payment' }),
    ).toBeInTheDocument();

    const orderPosts = postRequests(api, '/api/orders');
    const paymentPosts = postRequests(api, '/api/payments');

    expect(orderPosts).toHaveLength(1);
    expect(paymentPosts).toHaveLength(2);
    expect(paymentPosts[0]).toEqual({
      url: `${API_BASE_URL}/api/payments`,
      method: 'POST',
      body: { orderId: ORDER_ID },
    });
    expect(paymentPosts[1]).toEqual({
      url: `${API_BASE_URL}/api/payments`,
      method: 'POST',
      body: { orderId: ORDER_ID },
    });
  });

  it('shows a safe provider failure message and lets the user start a new payment attempt', async () => {
    const finalPayment = makePayment('pending', { amount: 4900 });
    const api = createCheckoutApi({
      payment: finalPayment,
      onPayment: (_request, attempt) => {
        if (attempt === 1) {
          return apiFailure(
            504,
            'PROVIDER_TIMEOUT',
            'The payment provider did not respond in time. Please try again.',
          );
        }

        return apiSuccess(finalPayment, 201);
      },
    });
    const user = userEvent.setup();

    renderApp([`/checkout/${PRODUCT_ID}`]);
    await fillCheckoutForm(user);

    await user.click(
      screen.getByRole('button', {
        name: 'Place order and start payment',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Your order is in.' }),
    ).toBeInTheDocument();

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('Payment not started');
    expect(alert).toHaveTextContent(
      'Your order was created, but the payment could not be started. The payment provider did not respond in time. Please try again.',
    );
    expect(alert).not.toHaveTextContent(/raw|stack|token/i);
    expect(screen.getByRole('button', { name: 'Try payment again' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Try payment again' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Awaiting payment' }),
    ).toBeInTheDocument();
    expect(postRequests(api, '/api/orders')).toHaveLength(1);
    expect(postRequests(api, '/api/payments')).toHaveLength(2);
  }, 15_000);
});
