import type { PaymentStatus } from '../payment.types.js';

export interface InitiatePaymentInput {
  readonly paymentId: string;
  readonly orderId: string;
  readonly amount: number;
  readonly currency: string;
  readonly customer: {
    readonly name: string;
    readonly email: string;
  };
}

/**
 * Provider-agnostic result. Adapters must normalize gateway responses into
 * these fields and internal payment statuses before returning them.
 */
export interface ProviderPaymentResult {
  readonly providerTransactionId: string | null;
  readonly status: PaymentStatus;
}

/**
 * Contract for future payment gateway adapters. Implementations own all
 * provider-specific transport and payload details; callers only see
 * normalized results or a PaymentProviderError.
 */
export interface PaymentProvider {
  readonly name: string;
  initiatePayment(input: InitiatePaymentInput): Promise<ProviderPaymentResult>;
}

export interface PaymentProviderErrorOptions {
  readonly provider: string;
  readonly code: string;
  readonly retryable?: boolean;
  readonly cause?: unknown;
}

export class PaymentProviderError extends Error {
  readonly provider: string;
  readonly code: string;
  readonly retryable: boolean;

  constructor(message: string, options: PaymentProviderErrorOptions) {
    super(
      message,
      options.cause === undefined ? undefined : { cause: options.cause },
    );
    this.name = 'PaymentProviderError';
    this.provider = options.provider;
    this.code = options.code;
    this.retryable = options.retryable ?? false;
  }
}
