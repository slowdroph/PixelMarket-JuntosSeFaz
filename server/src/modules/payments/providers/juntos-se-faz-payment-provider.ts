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
 * Converte centavos inteiros no valor monetário decimal esperado pelo
 * gateway sem usar aritmética de ponto flutuante no total interno.
 * A divisão acontece apenas nesta fronteira do provedor.
 */
export function centsToGatewayAmount(cents: number): number {
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new RangeError(
      'O valor do pagamento deve ser um número inteiro positivo em centavos.',
    );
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
        'O provedor de pagamento retornou um status de pagamento não reconhecido.',
      );
  }
}

function mapHttpStatusToProviderError(httpStatus: number): PaymentProviderError {
  if (AUTHORIZATION_ERROR_STATUSES.has(httpStatus)) {
    return providerError(
      'PROVIDER_AUTH_FAILED',
      'O provedor de pagamento rejeitou as credenciais da integração.',
    );
  }

  if (REQUEST_ERROR_STATUSES.has(httpStatus)) {
    return providerError(
      'PROVIDER_REQUEST_REJECTED',
      'O provedor de pagamento rejeitou a solicitação de pagamento.',
    );
  }

  if (httpStatus === 429) {
    return providerError(
      'PROVIDER_RATE_LIMITED',
      'O limite de requisições do provedor de pagamento foi excedido.',
      { retryable: true },
    );
  }

  if (httpStatus >= 500) {
    return providerError(
      'PROVIDER_UNAVAILABLE',
      'O provedor de pagamento está temporariamente indisponível.',
      { retryable: true },
    );
  }

  return providerError(
    'PROVIDER_REQUEST_FAILED',
    'O provedor de pagamento não conseguiu processar a solicitação de pagamento.',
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
      throw new Error('O token da API do Juntos Se Faz é obrigatório.');
    }

    const timeoutMs = options.timeoutMs ?? JUNTOS_SEFAZ_DEFAULT_TIMEOUT_MS;

    if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError(
        'O tempo limite das requisições ao Juntos Se Faz deve ser um número inteiro positivo.',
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
          // Apenas os campos de pagamento documentados são enviados. O status
          // nunca é enviado e os dados pessoais do cliente nunca são repassados ao gateway.
          body: JSON.stringify({
            amount,
            currency: input.currency,
            reference,
            method: 'pix',
          }),
          // O endpoint documentado do gateway não redireciona. Nunca siga um
          // redirecionamento, pois isso poderia encaminhar o cabeçalho Authorization.
          redirect: 'error',
          signal: controller.signal,
        });
      } catch (error: unknown) {
        if (controller.signal.aborted || isAbortError(error)) {
          throw providerError(
            'PROVIDER_TIMEOUT',
            'O provedor de pagamento não respondeu a tempo.',
            { retryable: true, cause: error },
          );
        }

        throw providerError(
          'PROVIDER_UNAVAILABLE',
          'Não foi possível acessar o provedor de pagamento.',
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
            'O provedor de pagamento não respondeu a tempo.',
            { retryable: true, cause: error },
          );
        }

        throw providerError(
          'PROVIDER_INVALID_RESPONSE',
          'O provedor de pagamento retornou um JSON inválido.',
          { cause: error },
        );
      }

      const parsed = juntosPaymentResponseSchema.safeParse(payload);

      if (!parsed.success) {
        throw providerError(
          'PROVIDER_INVALID_RESPONSE',
          'O provedor de pagamento retornou uma resposta malformada.',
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
          'A resposta do provedor de pagamento não correspondeu à solicitação de pagamento.',
        );
      }

      const status = mapJuntosStatusToPaymentStatus(data.status);
      const pixCode = data.pix_code ?? null;
      // Os códigos PIX de staging são simulados e não podem transferir dinheiro.
      // Resultados terminais não carregam instruções de pagamento, mesmo quando o sandbox
      // devolve um pix_code junto com eles.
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
