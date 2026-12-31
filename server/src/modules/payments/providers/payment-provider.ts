import type {
  ConfiguredPaymentProviderName,
  PaymentInstructions,
  PaymentStatus,
  ProviderEnvironment,
} from '../payment.types.js';

export interface InitiatePaymentInput {
  readonly paymentId: string;
  readonly orderId: string;
  /** Valor em centavos inteiros. Os adaptadores convertem na fronteira do provedor. */
  readonly amount: number;
  readonly currency: string;
}

/**
 * Resultado independente de provedor. Os adaptadores devem normalizar as
 * respostas do gateway para estes campos e para os status internos de
 * pagamento antes de retorná-los.
 */
export interface ProviderPaymentResult {
  readonly providerTransactionId: string | null;
  readonly status: PaymentStatus;
  readonly providerEnvironment: ProviderEnvironment;
  readonly simulated: boolean;
  readonly instructions: PaymentInstructions | null;
}

/**
 * Contrato para adaptadores de gateway de pagamento. As implementações são
 * responsáveis pelos detalhes de transporte e payload específicos do provedor;
 * os chamadores veem apenas resultados normalizados ou um PaymentProviderError.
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
