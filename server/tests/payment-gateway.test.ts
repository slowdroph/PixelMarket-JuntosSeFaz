import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { AppError, toErrorResponseBody } from '../src/common/errors.js';
import { OrderModel, type OrderDocument } from '../src/modules/orders/order.model.js';
import { PaymentModel } from '../src/modules/payments/payment.model.js';
import { createPayment } from '../src/modules/payments/payment.service.js';
import { JuntosSeFazPaymentProvider } from '../src/modules/payments/providers/juntos-se-faz-payment-provider.js';
import {
  PaymentProviderError,
  type PaymentProvider,
  type ProviderPaymentResult,
} from '../src/modules/payments/providers/payment-provider.js';
import {
  parseBody,
  paymentListResponseSchema,
  paymentResponseSchema,
} from './api-schemas.js';
import { createTestProduct } from './helpers.js';

const TEST_TOKEN = 'test-token-not-a-real-credential';

interface GatewayCall {
  url: string;
  method: string;
  headers: Headers;
  body: Record<string, unknown>;
}

function jsonResponse(body: unknown, status = 201): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function readJsonBody(rawBody: RequestInit['body']): Record<string, unknown> {
  if (typeof rawBody !== 'string') {
    throw new Error('Expected a JSON string request body.');
  }

  return JSON.parse(rawBody) as Record<string, unknown>;
}

function createGatewayFetch(
  status: 'pending' | 'approved' | 'declined' | 'failed' = 'pending',
): { fetchImpl: typeof fetch; calls: GatewayCall[] } {
  const calls: GatewayCall[] = [];
  const fetchImpl: typeof fetch = (input, init) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const body = readJsonBody(init?.body);

    calls.push({
      url,
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      body,
    });

    return Promise.resolve(
      jsonResponse({
        ...body,
        id: 'payments_0123456789abcdef',
        type: 'payments',
        status,
        environment: 'staging',
        simulated: true,
        created_at: '2026-01-01T12:00:00.000Z',
        pix_code: 'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef',
      }),
    );
  };

  return { fetchImpl, calls };
}

async function createBrlOrder(price = 3990): Promise<OrderDocument> {
  const product = await createTestProduct({ price, currency: 'BRL' });

  return OrderModel.create({
    customerName: 'Ada Lovelace',
    customerEmail: 'ada@example.com',
    product: product._id,
    quantity: 1,
    unitPrice: price,
    totalAmount: price,
    currency: 'BRL',
    status: 'pending',
  });
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error: unknown) {
    return error;
  }

  throw new Error('Expected the promise to reject.');
}

describe('payment initiation with Juntos Se Faz adapter', () => {
  it('sends the documented request and persists provider transaction and PIX data', async () => {
    const order = await createBrlOrder(3990);
    const { fetchImpl, calls } = createGatewayFetch('pending');
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });

    const payment = await createPayment({ orderId: order._id.toString() }, provider);

    expect(calls).toHaveLength(1);
    const call = calls[0];

    expect(call).toBeDefined();
    if (call === undefined) {
      throw new Error('Expected the gateway fetch to be called.');
    }

    expect(call.url).toBe(
      'https://www.juntosefaz.com.br/gateway/api/v1/payments',
    );
    expect(call.method).toBe('POST');
    expect(call.headers.get('Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
    expect(call.body).toEqual({
      amount: 39.9,
      currency: 'BRL',
      reference: `pixelmarket-${payment.id}`,
      method: 'pix',
    });
    expect(call.body).not.toHaveProperty('status');
    expect(call.body).not.toHaveProperty('name');
    expect(call.body).not.toHaveProperty('email');

    expect(payment).toMatchObject({
      orderId: order._id.toString(),
      provider: 'juntos-se-faz',
      providerTransactionId: 'payments_0123456789abcdef',
      providerEnvironment: 'staging',
      simulated: true,
      instructions: {
        method: 'pix',
        code: 'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef',
        payable: false,
      },
      amount: 3990,
      currency: 'BRL',
      status: 'pending',
    });
    expect(JSON.stringify(payment)).not.toContain(TEST_TOKEN);

    const stored = await PaymentModel.findById(payment.id).exec();

    expect(stored?.provider).toBe('juntos-se-faz');
    expect(stored?.providerTransactionId).toBe('payments_0123456789abcdef');
    expect(stored?.providerEnvironment).toBe('staging');
    expect(stored?.simulated).toBe(true);
    expect(stored?.instructions).toMatchObject({
      method: 'pix',
      code: 'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef',
      payable: false,
    });

    const getResponse = await request(app)
      .get(`/api/payments/${payment.id}`)
      .expect(200);
    expect(parseBody(paymentResponseSchema, getResponse).data).toEqual(payment);

    const listResponse = await request(app)
      .get('/api/payments')
      .query({ orderId: order._id.toString() })
      .expect(200);
    expect(parseBody(paymentListResponseSchema, listResponse).data).toEqual([
      payment,
    ]);
  });

  it('converts 14990 cents to 149.90 at the gateway boundary', async () => {
    const order = await createBrlOrder(14990);
    const { fetchImpl, calls } = createGatewayFetch('pending');
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });

    const payment = await createPayment({ orderId: order._id.toString() }, provider);

    expect(calls[0]?.body.amount).toBe(149.9);
    expect(calls[0]?.body.currency).toBe('BRL');
    expect(payment.amount).toBe(14990);
  });

  it.each([
    ['approved', 'approved'],
    ['declined', 'rejected'],
    ['failed', 'failed'],
  ] as const)(
    'maps gateway %s to internal %s through valid trusted transitions',
    async (gatewayStatus, expectedStatus) => {
      const order = await createBrlOrder();
      const { fetchImpl } = createGatewayFetch(gatewayStatus);
      const provider = new JuntosSeFazPaymentProvider({
        apiToken: TEST_TOKEN,
        fetchImpl,
      });

      const payment = await createPayment(
        { orderId: order._id.toString() },
        provider,
      );

      expect(payment.status).toBe(expectedStatus);
      expect(payment.providerTransactionId).toBe(
        'payments_0123456789abcdef',
      );
      expect(payment.providerEnvironment).toBe('staging');
      expect(payment.simulated).toBe(true);
      expect(payment.instructions).toBeNull();

      const stored = await PaymentModel.findById(payment.id).exec();

      expect(stored?.status).toBe(expectedStatus);
      expect(stored?.providerTransactionId).toBe(
        'payments_0123456789abcdef',
      );
      expect(stored?.instructions).toBeUndefined();
      expect(await PaymentModel.countDocuments({ order: order._id })).toBe(1);
    },
  );

  it('fails closed and marks the payment failed when the gateway returns an unknown status', async () => {
    const order = await createBrlOrder();
    const rawBody = {
      amount: 39.9,
      currency: 'BRL',
      reference: 'will-be-replaced',
      method: 'pix',
      id: 'payments_0123456789abcdef',
      type: 'payments',
      status: 'refunded',
      environment: 'staging',
      simulated: true,
      pix_code: 'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef',
    };
    const fetchImpl: typeof fetch = (_input, init) => {
      const body = readJsonBody(init?.body);
      return Promise.resolve(
        jsonResponse({ ...rawBody, reference: body.reference }),
      );
    };
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });

    const error = await captureError(
      createPayment({ orderId: order._id.toString() }, provider),
    );

    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.statusCode).toBe(502);
    expect(appError.code).toBe('PROVIDER_UNKNOWN_STATUS');
    expect(appError.message).toBe(
      'O provedor de pagamento retornou um status de pagamento não reconhecido.',
    );

    const payments = await PaymentModel.find({ order: order._id }).exec();

    expect(payments).toHaveLength(1);
    expect(payments[0]?.status).toBe('failed');
    expect(payments[0]?.providerTransactionId).toBeUndefined();
    expect(payments[0]?.instructions).toBeUndefined();
  });

  it('maps provider HTTP failures to safe API errors and marks the payment failed', async () => {
    const cases: ReadonlyArray<readonly [number, number, string]> = [
      [401, 502, 'PROVIDER_AUTH_FAILED'],
      [422, 502, 'PROVIDER_REQUEST_REJECTED'],
      [429, 503, 'PROVIDER_RATE_LIMITED'],
      [500, 503, 'PROVIDER_UNAVAILABLE'],
    ];

    for (const [gatewayStatus, expectedApiStatus, expectedCode] of cases) {
      const order = await createBrlOrder();
      const rawSecret = 'raw-provider-body-secret';
      const fetchImpl: typeof fetch = () =>
        Promise.resolve(
          new Response(
            JSON.stringify({ error: rawSecret, token: TEST_TOKEN }),
            {
              status: gatewayStatus,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        );
      const provider = new JuntosSeFazPaymentProvider({
        apiToken: TEST_TOKEN,
        fetchImpl,
      });

      const error = await captureError(
        createPayment({ orderId: order._id.toString() }, provider),
      );

      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.statusCode).toBe(expectedApiStatus);
      expect(appError.code).toBe(expectedCode);
      expect(appError.message).not.toContain(rawSecret);
      expect(appError.message).not.toContain(TEST_TOKEN);

      const payments = await PaymentModel.find({ order: order._id }).exec();

      expect(payments).toHaveLength(1);
      expect(payments[0]?.status).toBe('failed');
      expect(payments[0]?.providerTransactionId).toBeUndefined();
    }
  });
});

describe('payment failure handling after internal creation', () => {
  const providerErrorCases: ReadonlyArray<
    readonly [string, number, RegExp]
  > = [
    ['PROVIDER_AUTH_FAILED', 502, /credenciais/i],
    ['PROVIDER_REQUEST_REJECTED', 502, /rejeitou a solicitação de pagamento/i],
    ['PROVIDER_RATE_LIMITED', 503, /muitas requisições/i],
    ['PROVIDER_UNAVAILABLE', 503, /temporariamente indisponível/i],
    ['PROVIDER_TIMEOUT', 504, /não respondeu a tempo/i],
    ['PROVIDER_INVALID_RESPONSE', 502, /resposta inválida/i],
    ['PROVIDER_UNKNOWN_STATUS', 502, /status de pagamento não reconhecido/i],
  ];

  function createFailingProvider(
    error: Error,
    name: 'mock' | 'juntos-se-faz' = 'juntos-se-faz',
  ): PaymentProvider {
    return {
      name,
      initiatePayment(): Promise<ProviderPaymentResult> {
        return Promise.reject(error);
      },
    };
  }

  it.each(providerErrorCases)(
    'maps provider error %s to HTTP %i, hides raw details and leaves no pending payment',
    async (providerCode, expectedStatus, messagePattern) => {
      const order = await createBrlOrder();
      const rawSecret = 'raw-provider-detail-secret';
      const provider = createFailingProvider(
        new PaymentProviderError(
          `upstream said ${rawSecret} using ${TEST_TOKEN}`,
          {
            provider: 'juntos-se-faz',
            code: providerCode,
            cause: new Error(rawSecret),
          },
        ),
      );

      const error = await captureError(
        createPayment({ orderId: order._id.toString() }, provider),
      );

      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.statusCode).toBe(expectedStatus);
      expect(appError.code).toBe(providerCode);
      expect(appError.message).toMatch(messagePattern);
      expect(appError.message).not.toContain(rawSecret);
      expect(appError.message).not.toContain(TEST_TOKEN);

      const responseBody = JSON.stringify(toErrorResponseBody(appError));
      expect(responseBody).not.toContain(rawSecret);
      expect(responseBody).not.toContain(TEST_TOKEN);

      const payments = await PaymentModel.find({ order: order._id }).exec();

      expect(payments).toHaveLength(1);
      expect(payments[0]?.status).toBe('failed');
      expect(payments[0]?.provider).toBe('juntos-se-faz');
      expect(payments[0]?.providerTransactionId).toBeUndefined();
      expect(payments[0]?.providerEnvironment).toBeUndefined();
      expect(payments[0]?.instructions).toBeUndefined();
    },
  );

  it('hides unexpected provider exceptions behind a generic safe error', async () => {
    const order = await createBrlOrder();
    const rawSecret = 'unexpected-provider-bug-secret';
    const provider = createFailingProvider(new Error(rawSecret));

    const error = await captureError(
      createPayment({ orderId: order._id.toString() }, provider),
    );

    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.statusCode).toBe(502);
    expect(appError.code).toBe('PAYMENT_PROVIDER_FAILED');
    expect(appError.message).toBe(
      'O provedor de pagamento não conseguiu iniciar o pagamento. Tente novamente.',
    );
    expect(appError.message).not.toContain(rawSecret);

    const payments = await PaymentModel.find({ order: order._id }).exec();

    expect(payments).toHaveLength(1);
    expect(payments[0]?.status).toBe('failed');
  });

  it('treats a malformed provider result as a safe provider error and fails the payment', async () => {
    const order = await createBrlOrder();
    const provider: PaymentProvider = {
      name: 'mock',
      initiatePayment(): Promise<ProviderPaymentResult> {
        return Promise.resolve({
          providerTransactionId: '   ',
          status: 'pending',
          providerEnvironment: 'mock',
          simulated: true,
          instructions: null,
        });
      },
    };

    const error = await captureError(
      createPayment({ orderId: order._id.toString() }, provider),
    );

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      statusCode: 502,
      code: 'PROVIDER_INVALID_RESPONSE',
    });

    const payments = await PaymentModel.find({ order: order._id }).exec();

    expect(payments).toHaveLength(1);
    expect(payments[0]?.status).toBe('failed');
  });

  it('treats an internal cancelled status from a provider as an unknown provider result', async () => {
    const order = await createBrlOrder();
    const provider: PaymentProvider = {
      name: 'mock',
      initiatePayment(): Promise<ProviderPaymentResult> {
        return Promise.resolve({
          providerTransactionId: 'mock_txn',
          status: 'cancelled',
          providerEnvironment: 'mock',
          simulated: true,
          instructions: null,
        });
      },
    };

    const error = await captureError(
      createPayment({ orderId: order._id.toString() }, provider),
    );

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      statusCode: 502,
      code: 'PROVIDER_UNKNOWN_STATUS',
    });

    const payments = await PaymentModel.find({ order: order._id }).exec();

    expect(payments).toHaveLength(1);
    expect(payments[0]?.status).toBe('failed');
  });

  it('forces simulated PIX instructions to be non-payable', async () => {
    const order = await createBrlOrder();
    const provider: PaymentProvider = {
      name: 'juntos-se-faz',
      initiatePayment(): Promise<ProviderPaymentResult> {
        return Promise.resolve({
          providerTransactionId: 'payments_test',
          status: 'pending',
          providerEnvironment: 'staging',
          simulated: true,
          instructions: {
            method: 'pix',
            code: 'SIMULATED_PIX_CODE',
            payable: true,
          },
        });
      },
    };

    const payment = await createPayment(
      { orderId: order._id.toString() },
      provider,
    );

    expect(payment.instructions).toEqual({
      method: 'pix',
      code: 'SIMULATED_PIX_CODE',
      payable: false,
    });
    expect(payment.providerEnvironment).toBe('staging');
    expect(payment.simulated).toBe(true);

    const stored = await PaymentModel.findById(payment.id).exec();
    expect(stored?.instructions?.payable).toBe(false);
  });

  it('fails closed when a provider transaction id is already attached to another payment', async () => {
    const firstOrder = await createBrlOrder();
    const secondOrder = await createBrlOrder();
    const provider: PaymentProvider = {
      name: 'juntos-se-faz',
      initiatePayment(): Promise<ProviderPaymentResult> {
        return Promise.resolve({
          providerTransactionId: 'payments_shared_transaction',
          status: 'pending',
          providerEnvironment: 'staging',
          simulated: true,
          instructions: null,
        });
      },
    };

    const firstPayment = await createPayment(
      { orderId: firstOrder._id.toString() },
      provider,
    );

    expect(firstPayment.providerTransactionId).toBe(
      'payments_shared_transaction',
    );

    const error = await captureError(
      createPayment({ orderId: secondOrder._id.toString() }, provider),
    );

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      statusCode: 409,
      code: 'PAYMENT_PROVIDER_TRANSACTION_CONFLICT',
    });

    const firstStored = await PaymentModel.findById(firstPayment.id).exec();
    const secondPayments = await PaymentModel.find({
      order: secondOrder._id,
    }).exec();

    expect(firstStored?.status).toBe('pending');
    expect(firstStored?.providerTransactionId).toBe(
      'payments_shared_transaction',
    );
    expect(secondPayments).toHaveLength(1);
    expect(secondPayments[0]?.status).toBe('failed');
    expect(secondPayments[0]?.providerTransactionId).toBeUndefined();
  });

  it('allows a new attempt after a provider failure and never calls the provider for an active payment', async () => {
    const order = await createBrlOrder();
    const provider = createFailingProvider(
      new PaymentProviderError('Provider timeout.', {
        provider: 'juntos-se-faz',
        code: 'PROVIDER_TIMEOUT',
        retryable: true,
      }),
    );

    const failedError = await captureError(
      createPayment({ orderId: order._id.toString() }, provider),
    );
    expect(failedError).toMatchObject({
      statusCode: 504,
      code: 'PROVIDER_TIMEOUT',
    });

    const retryPayment = await createPayment({ orderId: order._id.toString() });

    expect(retryPayment.provider).toBe('mock');
    expect(retryPayment.status).toBe('pending');
    expect(await PaymentModel.countDocuments({ order: order._id })).toBe(2);

    let providerCalled = false;
    const shouldNotRun: PaymentProvider = {
      name: 'juntos-se-faz',
      initiatePayment(): Promise<ProviderPaymentResult> {
        providerCalled = true;
        return Promise.resolve({
          providerTransactionId: 'should_not_happen',
          status: 'pending',
          providerEnvironment: 'staging',
          simulated: true,
          instructions: null,
        });
      },
    };

    const duplicateError = await captureError(
      createPayment({ orderId: order._id.toString() }, shouldNotRun),
    );

    expect(duplicateError).toMatchObject({
      statusCode: 409,
      code: 'PAYMENT_ALREADY_EXISTS',
    });
    expect(providerCalled).toBe(false);
    expect(await PaymentModel.countDocuments({ order: order._id })).toBe(2);
  });
});
