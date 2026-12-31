import { z } from 'zod';
import type {
  PaymentInstructions,
  PaymentStatus,
} from '../payment.types.js';
import {
  PaymentProviderError,
  type InitiatePaymentInput,
  type PaymentProvider,
  type ProviderPaymentResult,
} from './payment-provider.js';

export const JUNTOS_SEFAZ_PROVIDER_NAME = 'juntos-se-faz' as const;
export const JUNTOS_SEFAZ_BASE_URL =
  'https://www.juntosefaz.com.br/gateway/api/v1';
export const JUNTOS_SEFAZ_DEFAULT_TIMEOUT_MS = 10_000;

const AUTHORIZATION_ERROR_STATUSES = new Set([401, 403]);
const REQUEST_ERROR_STATUSES = new Set([400, 404, 413, 422]);

export const JUNTOS_SEFAZ_REFERENCE_PREFIX = 'pixelmarket-';

const juntosPaymentResponseSchema = z.object({
  id: z.string().trim().min(1).max(255),
  type: z.literal('payments'),
  status: z.string().trim().min(1),
  environment: z.literal('staging'),
  simulated: z.literal(true),
  reference: z.string(),
  currency: z.string(),
  amount: z.number().finite().positive(),
  method: z.literal('pix'),
  pix_code: z.string().trim().min(1).max(4096).nullable().optional(),
});

export interface JuntosSeFazPaymentProviderOptions {
  readonly apiToken: string;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'AbortError' || error.name === 'TimeoutError')
  );
}

function providerError(
  code: string,
  message: string,
  options: { retryable?: boolean; cause?: unknown } = {},
): PaymentProviderError {
  return new PaymentProviderError(message, {
    provider: JUNTOS_SEFAZ_PROVIDER_NAME,
    code,
    ...(options.retryable === undefined
      ? {}
      : { retryable: options.retryable }),
    ...(options.cause === undefined ? {} : { cause: options.cause }),
  });
}

/**
 * Converts integer cents into the decimal monetary value expected by the
 * gateway without using floating-point arithmetic for the internal total.
 * The division happens only at this provider boundary.
 */
export function centsToGatewayAmount(cents: number): number {
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new RangeError('Payment amount must be a positive integer in cents.');
  }

  const wholeUnits = Math.trunc(cents / 100);
  const fractionalCents = cents % 100;

  return wholeUnits + fractionalCents / 100;
}

export function buildPaymentReference(paymentId: string): string {
  return `${JUNTOS_SEFAZ_REFERENCE_PREFIX}${paymentId}`;
}

export function mapJuntosStatusToPaymentStatus(status: string): PaymentStatus {
  switch (status) {
    case 'pending':
      return 'pending';
    case 'approved':
      return 'approved';
    case 'declined':
      return 'rejected';
    case 'failed':
      return 'failed';
    default:
      throw providerError(
        'PROVIDER_UNKNOWN_STATUS',
        'The payment provider returned an unrecognized payment status.',
      );
  }
}

function mapHttpStatusToProviderError(httpStatus: number): PaymentProviderError {
  if (AUTHORIZATION_ERROR_STATUSES.has(httpStatus)) {
    return providerError(
      'PROVIDER_AUTH_FAILED',
      'The payment provider rejected the integration credentials.',
    );
  }

  if (REQUEST_ERROR_STATUSES.has(httpStatus)) {
    return providerError(
      'PROVIDER_REQUEST_REJECTED',
      'The payment provider rejected the payment request.',
    );
  }

  if (httpStatus === 429) {
    return providerError(
      'PROVIDER_RATE_LIMITED',
      'The payment provider rate limit was exceeded.',
      { retryable: true },
    );
  }

  if (httpStatus >= 500) {
    return providerError(
      'PROVIDER_UNAVAILABLE',
      'The payment provider is temporarily unavailable.',
      { retryable: true },
    );
  }

  return providerError(
    'PROVIDER_REQUEST_FAILED',
    'The payment provider could not process the payment request.',
  );
}

export class JuntosSeFazPaymentProvider implements PaymentProvider {
  readonly name = JUNTOS_SEFAZ_PROVIDER_NAME;

  private readonly apiToken: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: JuntosSeFazPaymentProviderOptions) {
    const token = options.apiToken.trim();

    if (token.length === 0) {
      throw new Error('Juntos Se Faz API token is required.');
    }

    const timeoutMs = options.timeoutMs ?? JUNTOS_SEFAZ_DEFAULT_TIMEOUT_MS;

    if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError(
        'Juntos Se Faz request timeout must be a positive integer.',
      );
    }

    this.apiToken = token;
    this.baseUrl = (options.baseUrl ?? JUNTOS_SEFAZ_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = timeoutMs;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async initiatePayment(
    input: InitiatePaymentInput,
  ): Promise<ProviderPaymentResult> {
    const amount = centsToGatewayAmount(input.amount);
    const reference = buildPaymentReference(input.paymentId);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      let response: Response;

      try {
        response = await this.fetchImpl(`${this.baseUrl}/payments`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiToken}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          // Only the documented payment fields are sent. Status is never sent
          // and customer personal data is never forwarded to the gateway.
          body: JSON.stringify({
            amount,
            currency: input.currency,
            reference,
            method: 'pix',
          }),
          // The documented gateway endpoint does not redirect. Never follow a
          // redirect, since that could forward the Authorization header.
          redirect: 'error',
          signal: controller.signal,
        });
      } catch (error: unknown) {
        if (controller.signal.aborted || isAbortError(error)) {
          throw providerError(
            'PROVIDER_TIMEOUT',
            'The payment provider did not respond in time.',
            { retryable: true, cause: error },
          );
        }

        throw providerError(
          'PROVIDER_UNAVAILABLE',
          'The payment provider could not be reached.',
          { retryable: true, cause: error },
        );
      }

      if (!response.ok) {
        throw mapHttpStatusToProviderError(response.status);
      }

      let payload: unknown;

      try {
        payload = await response.json();
      } catch (error: unknown) {
        if (controller.signal.aborted || isAbortError(error)) {
          throw providerError(
            'PROVIDER_TIMEOUT',
            'The payment provider did not respond in time.',
            { retryable: true, cause: error },
          );
        }

        throw providerError(
          'PROVIDER_INVALID_RESPONSE',
          'The payment provider returned invalid JSON.',
          { cause: error },
        );
      }

      const parsed = juntosPaymentResponseSchema.safeParse(payload);

      if (!parsed.success) {
        throw providerError(
          'PROVIDER_INVALID_RESPONSE',
          'The payment provider returned a malformed response.',
        );
      }

      const data = parsed.data;

      if (
        data.reference !== reference ||
        data.currency !== input.currency ||
        data.amount !== amount
      ) {
        throw providerError(
          'PROVIDER_INVALID_RESPONSE',
          'The payment provider response did not match the payment request.',
        );
      }

      const status = mapJuntosStatusToPaymentStatus(data.status);
      const pixCode = data.pix_code ?? null;
      // Staging PIX codes are simulated and cannot transfer money. Terminal
      // results do not carry payment instructions, even when the sandbox
      // echoes a pix_code alongside them.
      const instructions: PaymentInstructions | null =
        pixCode === null || status !== 'pending'
          ? null
          : {
              method: 'pix',
              code: pixCode,
              payable: false,
            };

      return {
        providerTransactionId: data.id,
        status,
        providerEnvironment: 'staging',
        simulated: true,
        instructions,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
