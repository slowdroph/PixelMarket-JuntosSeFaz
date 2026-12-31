import type {
  ConfiguredPaymentProviderName,
  PaymentInstructions,
  PaymentStatus,
  ProviderEnvironment,
} from '../payment.types.js';

export interface InitiatePaymentInput {
  readonly paymentId: string;
  readonly orderId: string;
  /** Amount in integer cents. Adapters convert at the provider boundary. */
  readonly amount: number;
  readonly currency: string;
}

/**
 * Provider-agnostic result. Adapters must normalize gateway responses into
 * these fields and internal payment statuses before returning them.
 */
export interface ProviderPaymentResult {
  readonly providerTransactionId: string | null;
  readonly status: PaymentStatus;
  readonly providerEnvironment: ProviderEnvironment;
  readonly simulated: boolean;
  readonly instructions: PaymentInstructions | null;
}

/**
 * Contract for payment gateway adapters. Implementations own all
 * provider-specific transport and payload details; callers only see
 * normalized results or a PaymentProviderError.
 */
export interface PaymentProvider {
  readonly name: ConfiguredPaymentProviderName;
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
