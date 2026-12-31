import { describe, expect, it } from 'vitest';
import {
  JUNTOS_SEFAZ_BASE_URL,
  JuntosSeFazPaymentProvider,
  buildPaymentReference,
  centsToGatewayAmount,
  mapJuntosStatusToPaymentStatus,
} from '../src/modules/payments/providers/juntos-se-faz-payment-provider.js';
import { PaymentProviderError } from '../src/modules/payments/providers/payment-provider.js';

const PAYMENT_ID = '64b7f0c2a1b2c3d4e5f6071a';
const TEST_TOKEN = 'test-token-not-a-real-credential';

function jsonResponse(body: unknown, status = 201): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function gatewayResponse(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    amount: 39.9,
    currency: 'BRL',
    reference: buildPaymentReference(PAYMENT_ID),
    method: 'pix',
    id: 'payments_0123456789abcdef',
    type: 'payments',
    status: 'pending',
    environment: 'staging',
    simulated: true,
    created_at: '2026-01-01T12:00:00.000Z',
    pix_code: 'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef',
    ...overrides,
  };
}

interface RecordedFetch {
  url: string;
  method: string;
  headers: Headers;
  body: Record<string, unknown>;
  redirect: RequestInit['redirect'];
}

function createRecordingFetch(
  respond: (recorded: RecordedFetch) => Response | Promise<Response>,
): { fetchImpl: typeof fetch; calls: RecordedFetch[] } {
  const calls: RecordedFetch[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const rawBody = typeof init?.body === 'string' ? init.body : '{}';
    const recorded: RecordedFetch = {
      url,
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      body: JSON.parse(rawBody) as Record<string, unknown>,
      redirect: init?.redirect,
    };

    calls.push(recorded);

    return respond(recorded);
  };

  return { fetchImpl, calls };
}

describe('JuntosSeFazPaymentProvider', () => {
  it('converts integer cents to the gateway decimal amount only at the boundary', () => {
    expect(centsToGatewayAmount(3990)).toBe(39.9);
    expect(centsToGatewayAmount(14990)).toBe(149.9);
    expect(centsToGatewayAmount(100)).toBe(1);
    expect(centsToGatewayAmount(5)).toBe(0.05);

    expect(() => centsToGatewayAmount(0)).toThrow(RangeError);
    expect(() => centsToGatewayAmount(-100)).toThrow(RangeError);
    expect(() => centsToGatewayAmount(39.9)).toThrow(RangeError);
    expect(() => centsToGatewayAmount(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      RangeError,
    );
  });

  it.each([
    ['pending', 'pending'],
    ['approved', 'approved'],
    ['declined', 'rejected'],
    ['failed', 'failed'],
  ] as const)('maps gateway status %s to %s', (gatewayStatus, expected) => {
    expect(mapJuntosStatusToPaymentStatus(gatewayStatus)).toBe(expected);
  });

  it.each(['processing', 'cancelled', 'refunded', 'APPROVED', ''])(
    'fails closed for unknown or unsupported gateway status %j',
    (gatewayStatus) => {
      expect(() => mapJuntosStatusToPaymentStatus(gatewayStatus)).toThrowError(
        PaymentProviderError,
      );

      try {
        mapJuntosStatusToPaymentStatus(gatewayStatus);
      } catch (error: unknown) {
        expect(error).toBeInstanceOf(PaymentProviderError);
        const providerError = error as PaymentProviderError;
        expect(providerError.code).toBe('PROVIDER_UNKNOWN_STATUS');
        expect(providerError.provider).toBe('juntos-se-faz');
      }
    },
  );

  it.each([
    [3990, 39.9],
    [14990, 149.9],
  ])(
    'posts the documented PIX request with Bearer auth, reference and no status field for %i cents',
    async (cents, expectedAmount) => {
      const { fetchImpl, calls } = createRecordingFetch((recorded) =>
        jsonResponse(
          gatewayResponse({
            amount: recorded.body.amount,
            currency: recorded.body.currency,
            reference: recorded.body.reference,
          }),
        ),
      );
      const provider = new JuntosSeFazPaymentProvider({
        apiToken: TEST_TOKEN,
        fetchImpl,
      });

      const result = await provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: '64b7f0c2a1b2c3d4e5f60719',
        amount: cents,
        currency: 'BRL',
      });

      expect(calls).toHaveLength(1);
      const call = calls[0];

      expect(call).toBeDefined();
      if (call === undefined) {
        throw new Error('Expected the gateway fetch to be called.');
      }

      expect(call.url).toBe(`${JUNTOS_SEFAZ_BASE_URL}/payments`);
      expect(call.url).toBe(
        'https://www.juntosefaz.com.br/gateway/api/v1/payments',
      );
      expect(call.method).toBe('POST');
      expect(call.headers.get('Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
      expect(call.headers.get('Content-Type')).toBe('application/json');
      expect(call.headers.get('Accept')).toBe('application/json');
      expect(call.redirect).toBe('error');
      expect(call.body).toEqual({
        amount: expectedAmount,
        currency: 'BRL',
        reference: `pixelmarket-${PAYMENT_ID}`,
        method: 'pix',
      });
      expect(Object.keys(call.body).sort()).toEqual([
        'amount',
        'currency',
        'method',
        'reference',
      ]);
      expect(call.body).not.toHaveProperty('status');
      expect(call.body).not.toHaveProperty('name');
      expect(call.body).not.toHaveProperty('email');

      expect(result).toEqual({
        providerTransactionId: 'payments_0123456789abcdef',
        status: 'pending',
        providerEnvironment: 'staging',
        simulated: true,
        instructions: {
          method: 'pix',
          code: 'SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef',
          payable: false,
        },
      });
    },
  );

  it('uses the documented default base URL and strips trailing slashes from overrides', async () => {
    const { fetchImpl, calls } = createRecordingFetch(() =>
      jsonResponse(gatewayResponse()),
    );

    const defaultProvider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });
    await defaultProvider.initiatePayment({
      paymentId: PAYMENT_ID,
      orderId: 'order-1',
      amount: 3990,
      currency: 'BRL',
    });

    const customProvider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      baseUrl: 'https://gateway.example.test/api/v1/',
      fetchImpl,
    });
    await customProvider.initiatePayment({
      paymentId: PAYMENT_ID,
      orderId: 'order-1',
      amount: 3990,
      currency: 'BRL',
    });

    expect(calls.map((call) => call.url)).toEqual([
      'https://www.juntosefaz.com.br/gateway/api/v1/payments',
      'https://gateway.example.test/api/v1/payments',
    ]);
  });

  it('normalizes a missing or null pix_code to null instructions', async () => {
    for (const pixCode of [null, undefined]) {
      const { fetchImpl } = createRecordingFetch(() =>
        jsonResponse(gatewayResponse({ pix_code: pixCode })),
      );
      const provider = new JuntosSeFazPaymentProvider({
        apiToken: TEST_TOKEN,
        fetchImpl,
      });

      const result = await provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: 'order-1',
        amount: 3990,
        currency: 'BRL',
      });

      expect(result.instructions).toBeNull();
      expect(result.status).toBe('pending');
    }
  });

  it.each(['approved', 'declined', 'failed'] as const)(
    'maps a %s response and does not expose PIX instructions for terminal results',
    async (gatewayStatus) => {
      const { fetchImpl } = createRecordingFetch(() =>
        jsonResponse(gatewayResponse({ status: gatewayStatus })),
      );
      const provider = new JuntosSeFazPaymentProvider({
        apiToken: TEST_TOKEN,
        fetchImpl,
      });

      const result = await provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: 'order-1',
        amount: 3990,
        currency: 'BRL',
      });

      expect(result.status).toBe(
        gatewayStatus === 'declined' ? 'rejected' : gatewayStatus,
      );
      expect(result.instructions).toBeNull();
      expect(result.simulated).toBe(true);
      expect(result.providerEnvironment).toBe('staging');
    },
  );

  it('fails closed for unknown response statuses', async () => {
    const { fetchImpl } = createRecordingFetch(() =>
      jsonResponse(gatewayResponse({ status: 'processing' })),
    );
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });

    await expect(
      provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: 'order-1',
        amount: 3990,
        currency: 'BRL',
      }),
    ).rejects.toMatchObject({
      name: 'PaymentProviderError',
      code: 'PROVIDER_UNKNOWN_STATUS',
      retryable: false,
    });
  });

  it.each([
    ['missing id', gatewayResponse({ id: undefined })],
    ['missing status', gatewayResponse({ status: undefined })],
    ['wrong type', gatewayResponse({ type: 'pix' })],
    ['non-staging environment', gatewayResponse({ environment: 'production' })],
    ['non-simulated response', gatewayResponse({ simulated: false })],
    ['wrong method', gatewayResponse({ method: 'card' })],
    ['empty pix_code', gatewayResponse({ pix_code: '   ' })],
    ['oversized id', gatewayResponse({ id: 'x'.repeat(256) })],
    ['oversized pix_code', gatewayResponse({ pix_code: 'x'.repeat(4097) })],
    ['mismatched reference', gatewayResponse({ reference: 'pixelmarket-other' })],
    ['mismatched currency', gatewayResponse({ currency: 'USD' })],
    ['mismatched amount', gatewayResponse({ amount: 40 })],
  ])('rejects a malformed response: %s', async (_caseName, responseBody) => {
    const { fetchImpl } = createRecordingFetch(() =>
      jsonResponse(responseBody),
    );
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });

    await expect(
      provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: 'order-1',
        amount: 3990,
        currency: 'BRL',
      }),
    ).rejects.toMatchObject({
      name: 'PaymentProviderError',
      code: 'PROVIDER_INVALID_RESPONSE',
    });
  });

  it('rejects invalid JSON responses without exposing the raw response body', async () => {
    const rawBody = '<html>upstream secret raw body</html>';
    const { fetchImpl } = createRecordingFetch(
      () =>
        new Response(rawBody, {
          status: 201,
          headers: { 'Content-Type': 'text/html' },
        }),
    );
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });

    let caught: unknown;
    try {
      await provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: 'order-1',
        amount: 3990,
        currency: 'BRL',
      });
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(PaymentProviderError);
    const providerError = caught as PaymentProviderError;
    expect(providerError.code).toBe('PROVIDER_INVALID_RESPONSE');
    expect(providerError.message).not.toContain('secret');
    expect(providerError.message).not.toContain(TEST_TOKEN);
  });

  it.each([
    [401, 'PROVIDER_AUTH_FAILED', false],
    [403, 'PROVIDER_AUTH_FAILED', false],
    [400, 'PROVIDER_REQUEST_REJECTED', false],
    [404, 'PROVIDER_REQUEST_REJECTED', false],
    [413, 'PROVIDER_REQUEST_REJECTED', false],
    [422, 'PROVIDER_REQUEST_REJECTED', false],
    [429, 'PROVIDER_RATE_LIMITED', true],
    [500, 'PROVIDER_UNAVAILABLE', true],
    [503, 'PROVIDER_UNAVAILABLE', true],
  ])(
    'maps non-2xx HTTP %i to %s without leaking provider bodies or credentials',
    async (status, expectedCode, expectedRetryable) => {
      const rawErrorBody = JSON.stringify({
        error: 'raw-provider-secret-error',
        token: TEST_TOKEN,
      });
      const { fetchImpl } = createRecordingFetch(
        () =>
          new Response(rawErrorBody, {
            status,
            headers: { 'Content-Type': 'application/json' },
          }),
      );
      const provider = new JuntosSeFazPaymentProvider({
        apiToken: TEST_TOKEN,
        fetchImpl,
      });

      let caught: unknown;
      try {
        await provider.initiatePayment({
          paymentId: PAYMENT_ID,
          orderId: 'order-1',
          amount: 3990,
          currency: 'BRL',
        });
      } catch (error: unknown) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(PaymentProviderError);
      const providerError = caught as PaymentProviderError;
      expect(providerError.code).toBe(expectedCode);
      expect(providerError.retryable).toBe(expectedRetryable);
      expect(providerError.message).not.toContain('raw-provider-secret-error');
      expect(providerError.message).not.toContain(TEST_TOKEN);
    },
  );

  it('normalizes network failures as retryable provider unavailability', async () => {
    const networkError = new TypeError('fetch failed with secret detail');
    const fetchImpl: typeof fetch = () => Promise.reject(networkError);
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });

    let caught: unknown;
    try {
      await provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: 'order-1',
        amount: 3990,
        currency: 'BRL',
      });
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(PaymentProviderError);
    const providerError = caught as PaymentProviderError;
    expect(providerError.code).toBe('PROVIDER_UNAVAILABLE');
    expect(providerError.retryable).toBe(true);
    expect(providerError.message).not.toContain('secret detail');
    expect(providerError.cause).toBe(networkError);
  });

  it('aborts slow requests and reports a retryable timeout', async () => {
    const fetchImpl: typeof fetch = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;

        if (signal === undefined || signal === null) {
          reject(new Error('Expected an AbortSignal on the gateway request.'));
          return;
        }

        signal.addEventListener(
          'abort',
          () => {
            const abortError = new Error('The operation was aborted.');
            abortError.name = 'AbortError';
            reject(abortError);
          },
          { once: true },
        );
      });
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      timeoutMs: 10,
      fetchImpl,
    });

    await expect(
      provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: 'order-1',
        amount: 3990,
        currency: 'BRL',
      }),
    ).rejects.toMatchObject({
      name: 'PaymentProviderError',
      code: 'PROVIDER_TIMEOUT',
      retryable: true,
    });
  });

  it('honors a fetch that rejects with a TimeoutError while reading the body', async () => {
    const fetchImpl: typeof fetch = () =>
      Promise.resolve({
        ok: true,
        status: 201,
        json: () => {
          const timeoutError = new Error('The operation timed out.');
          timeoutError.name = 'TimeoutError';
          return Promise.reject(timeoutError);
        },
      } as unknown as Response);
    const provider = new JuntosSeFazPaymentProvider({
      apiToken: TEST_TOKEN,
      fetchImpl,
    });

    await expect(
      provider.initiatePayment({
        paymentId: PAYMENT_ID,
        orderId: 'order-1',
        amount: 3990,
        currency: 'BRL',
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER_TIMEOUT',
      retryable: true,
    });
  });

  it('requires a non-empty token and a valid timeout in the constructor', () => {
    expect(
      () =>
        new JuntosSeFazPaymentProvider({
          apiToken: '   ',
        }),
    ).toThrow(/token da API do Juntos Se Faz é obrigatório/i);

    expect(
      () =>
        new JuntosSeFazPaymentProvider({
          apiToken: TEST_TOKEN,
          timeoutMs: 0,
        }),
    ).toThrow(RangeError);

    const provider = new JuntosSeFazPaymentProvider({
      apiToken: ` ${TEST_TOKEN} `,
    });
    expect(provider.name).toBe('juntos-se-faz');
  });
});
