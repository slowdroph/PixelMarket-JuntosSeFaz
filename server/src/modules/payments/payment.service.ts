import { z } from 'zod';
import { AppError } from '../../common/errors.js';
import { OrderModel } from '../orders/order.model.js';
import { PaymentModel, type PaymentDocument } from './payment.model.js';
import type { CreatePaymentInput } from './payment.schemas.js';
import {
  ACTIVE_PAYMENT_STATUSES,
  PAYMENT_INSTRUCTION_METHODS,
  PROVIDER_ENVIRONMENTS,
  canTransitionPaymentStatus,
  type PaymentInstructions,
  type PaymentProviderName,
  type PaymentStatus,
  type ProviderEnvironment,
} from './payment.types.js';
import { getConfiguredPaymentProvider } from './providers/configured-payment-provider.js';
import {
  PaymentProviderError,
  type PaymentProvider,
  type ProviderPaymentResult,
} from './providers/payment-provider.js';

export interface PaymentDto {
  id: string;
  orderId: string;
  provider: PaymentProviderName;
  providerTransactionId: string | null;
  providerEnvironment: ProviderEnvironment | null;
  simulated: boolean;
  instructions: PaymentInstructions | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TransitionPaymentOptions {
  providerTransactionId?: string;
}

interface NormalizedProviderResult {
  providerTransactionId: string | null;
  status: PaymentStatus;
  providerEnvironment: ProviderEnvironment;
  simulated: boolean;
  instructions: PaymentInstructions | null;
}

const PROVIDER_RESULT_STATUSES = new Set<string>([
  'pending',
  'processing',
  'approved',
  'rejected',
  'failed',
]);

const providerResultSchema = z
  .object({
    providerTransactionId: z.string().trim().min(1).max(255).nullable(),
    status: z.enum([
      'pending',
      'processing',
      'approved',
      'rejected',
      'failed',
    ]),
    providerEnvironment: z.enum(PROVIDER_ENVIRONMENTS),
    simulated: z.boolean(),
    instructions: z
      .object({
        method: z.enum(PAYMENT_INSTRUCTION_METHODS),
        code: z.string().trim().min(1).max(4096),
        payable: z.boolean(),
      })
      .strict()
      .nullable(),
  })
  .strict();

const PROVIDER_ERROR_RESPONSES: Record<
  string,
  { statusCode: number; message: string }
> = {
  PROVIDER_AUTH_FAILED: {
    statusCode: 502,
    message: 'O provedor de pagamento rejeitou as credenciais da integração.',
  },
  PROVIDER_REQUEST_REJECTED: {
    statusCode: 502,
    message: 'O provedor de pagamento rejeitou a solicitação de pagamento.',
  },
  PROVIDER_RATE_LIMITED: {
    statusCode: 503,
    message:
      'O provedor de pagamento está recebendo muitas requisições. Tente novamente em instantes.',
  },
  PROVIDER_UNAVAILABLE: {
    statusCode: 503,
    message:
      'O provedor de pagamento está temporariamente indisponível. Tente novamente em instantes.',
  },
  PROVIDER_TIMEOUT: {
    statusCode: 504,
    message: 'O provedor de pagamento não respondeu a tempo. Tente novamente.',
  },
  PROVIDER_INVALID_RESPONSE: {
    statusCode: 502,
    message: 'O provedor de pagamento retornou uma resposta inválida.',
  },
  PROVIDER_UNKNOWN_STATUS: {
    statusCode: 502,
    message:
      'O provedor de pagamento retornou um status de pagamento não reconhecido.',
  },
};

function providerResultError(
  provider: PaymentProviderName,
  code: 'PROVIDER_INVALID_RESPONSE' | 'PROVIDER_UNKNOWN_STATUS',
  message: string,
): PaymentProviderError {
  return new PaymentProviderError(message, { provider, code });
}

function parseProviderResult(
  provider: PaymentProviderName,
  rawResult: ProviderPaymentResult,
): NormalizedProviderResult {
  const candidate: unknown = rawResult;

  if (
    typeof candidate === 'object' &&
    candidate !== null &&
    'status' in candidate &&
    typeof candidate.status === 'string' &&
    !PROVIDER_RESULT_STATUSES.has(candidate.status)
  ) {
    throw providerResultError(
      provider,
      'PROVIDER_UNKNOWN_STATUS',
      'O provedor de pagamento retornou um status de pagamento não reconhecido.',
    );
  }

  const parsed = providerResultSchema.safeParse(candidate);

  if (!parsed.success) {
    throw providerResultError(
      provider,
      'PROVIDER_INVALID_RESPONSE',
      'O provedor de pagamento retornou dados de pagamento malformados.',
    );
  }

  const data = parsed.data;

  return {
    providerTransactionId: data.providerTransactionId,
    status: data.status,
    providerEnvironment: data.providerEnvironment,
    simulated: data.simulated,
    // Apenas pagamentos pendentes mantêm instruções, e instruções de staging/mock
    // nunca são pagáveis.
    instructions:
      data.status === 'pending' && data.instructions !== null
        ? {
            method: data.instructions.method,
            code: data.instructions.code,
            payable: false,
          }
        : null,
  };
}

function toProviderAppError(error: unknown): AppError {
  if (error instanceof PaymentProviderError) {
    const response = PROVIDER_ERROR_RESPONSES[error.code];

    if (response !== undefined) {
      return new AppError(response.statusCode, error.code, response.message, {
        cause: error,
      });
    }
  }

  return new AppError(
    502,
    'PAYMENT_PROVIDER_FAILED',
    'O provedor de pagamento não conseguiu iniciar o pagamento. Tente novamente.',
    { cause: error },
  );
}

export function toPaymentDto(payment: PaymentDocument): PaymentDto {
  return {
    id: payment._id.toString(),
    orderId: payment.order.toString(),
    provider: payment.provider,
    providerTransactionId: payment.providerTransactionId ?? null,
    providerEnvironment: payment.providerEnvironment ?? null,
    simulated: payment.simulated ?? false,
    instructions:
      payment.instructions === undefined
        ? null
        : {
            method: payment.instructions.method,
            code: payment.instructions.code,
            payable: payment.instructions.payable,
          },
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    createdAt: payment.createdAt.toISOString(),
    updatedAt: payment.updatedAt.toISOString(),
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

function assertOrderEligibleForPayment(order: {
  status: string;
  totalAmount: number;
}): void {
  if (
    order.status !== 'pending' ||
    !Number.isSafeInteger(order.totalAmount) ||
    order.totalAmount <= 0
  ) {
    throw new AppError(
      409,
      'ORDER_NOT_ELIGIBLE',
      'O pedido não está elegível para pagamento.',
    );
  }
}

async function markPaymentFailedAfterProviderError(
  paymentId: string,
): Promise<void> {
  try {
    await transitionPaymentStatus(paymentId, 'failed');
  } catch (transitionError: unknown) {
    // O pagamento pode já estar em estado terminal por causa de uma atualização concorrente.
    // Mantém o erro original do provedor como resposta da API.
    const reason =
      transitionError instanceof Error ? transitionError.name : 'desconhecido';
    console.error(
      `Não foi possível marcar o pagamento ${paymentId} como failed após um erro do provedor (${reason}).`,
    );
  }
}

async function persistProviderResult(
  paymentId: string,
  result: NormalizedProviderResult,
): Promise<PaymentDto> {
  const updateSet: Partial<{
    providerTransactionId: string;
    providerEnvironment: ProviderEnvironment;
    simulated: boolean;
    instructions: PaymentInstructions;
  }> = {
    providerEnvironment: result.providerEnvironment,
    simulated: result.simulated,
  };
  const updateUnset: Record<string, 1> = {};

  if (result.providerTransactionId === null) {
    updateUnset.providerTransactionId = 1;
  } else {
    updateSet.providerTransactionId = result.providerTransactionId;
  }

  if (result.instructions === null) {
    updateUnset.instructions = 1;
  } else {
    updateSet.instructions = result.instructions;
  }

  const update =
    Object.keys(updateUnset).length > 0
      ? { $set: updateSet, $unset: updateUnset }
      : { $set: updateSet };

  // Os dados do provedor são anexados enquanto o pagamento recém-criado ainda
  // está pendente. Alterações de status depois disso passam apenas por transitionPaymentStatus.
  const updated = await PaymentModel.findOneAndUpdate(
    { _id: paymentId, status: 'pending' },
    update,
    { returnDocument: 'after', runValidators: true },
  ).exec();

  if (updated === null) {
    throw new AppError(
      409,
      'PAYMENT_STATE_CHANGED',
      'O status do pagamento mudou antes que o resultado do provedor pudesse ser armazenado.',
    );
  }

  return toPaymentDto(updated);
}

export async function createPayment(
  input: CreatePaymentInput,
  provider: PaymentProvider = getConfiguredPaymentProvider(),
): Promise<PaymentDto> {
  const order = await OrderModel.findById(input.orderId).exec();

  if (order === null) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pedido não encontrado.');
  }

  assertOrderEligibleForPayment(order);

  const activePayment = await PaymentModel.exists({
    order: order._id,
    status: { $in: [...ACTIVE_PAYMENT_STATUSES] },
  });

  if (activePayment !== null) {
    throw new AppError(
      409,
      'PAYMENT_ALREADY_EXISTS',
      'Já existe um pagamento ativo para este pedido.',
    );
  }

  let payment: PaymentDocument;

  try {
    // Valor, moeda, provedor e status inicial são derivados apenas de dados
    // confiáveis. O cliente só escolhe o pedido.
    payment = await PaymentModel.create({
      order: order._id,
      provider: provider.name,
      amount: order.totalAmount,
      currency: order.currency,
      status: 'pending',
    });
  } catch (error: unknown) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        'PAYMENT_ALREADY_EXISTS',
        'Já existe um pagamento ativo para este pedido.',
        { cause: error },
      );
    }

    throw error;
  }

  const paymentId = payment._id.toString();
  let rawResult: ProviderPaymentResult;

  try {
    rawResult = await provider.initiatePayment({
      paymentId,
      orderId: order._id.toString(),
      amount: payment.amount,
      currency: payment.currency,
    });
  } catch (error: unknown) {
    await markPaymentFailedAfterProviderError(paymentId);
    throw toProviderAppError(error);
  }

  let result: NormalizedProviderResult;

  try {
    result = parseProviderResult(provider.name, rawResult);
  } catch (error: unknown) {
    await markPaymentFailedAfterProviderError(paymentId);
    throw toProviderAppError(error);
  }

  try {
    const paymentWithProviderData = await persistProviderResult(
      paymentId,
      result,
    );

    if (result.status === 'pending') {
      return paymentWithProviderData;
    }

    // pending -> approved/rejected não é uma transição válida. Encaminha esses
    // resultados pelo estado intermediário confiável "processing".
    if (result.status === 'approved' || result.status === 'rejected') {
      await transitionPaymentStatus(paymentId, 'processing');
    }

    return await transitionPaymentStatus(paymentId, result.status);
  } catch (error: unknown) {
    await markPaymentFailedAfterProviderError(paymentId);

    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        'PAYMENT_PROVIDER_TRANSACTION_CONFLICT',
        'O provedor de pagamento retornou uma transação que já está registrada.',
        { cause: error },
      );
    }

    if (error instanceof AppError) {
      throw error;
    }

    throw toProviderAppError(error);
  }
}

export async function getPaymentById(id: string): Promise<PaymentDto> {
  const payment = await PaymentModel.findById(id).exec();

  if (payment === null) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Pagamento não encontrado.');
  }

  return toPaymentDto(payment);
}

export async function listPaymentsByOrderId(
  orderId: string,
): Promise<PaymentDto[]> {
  const payments = await PaymentModel.find({ order: orderId })
    .sort({ createdAt: -1, _id: -1 })
    .exec();

  return payments.map(toPaymentDto);
}

/**
 * Ponto de entrada confiável, exclusivo do backend, para transições. Não existe
 * intencionalmente nenhuma rota HTTP que chame esta função, para que clientes
 * não possam aprovar pagamentos.
 */
export async function transitionPaymentStatus(
  paymentId: string,
  nextStatus: PaymentStatus,
  options: TransitionPaymentOptions = {},
): Promise<PaymentDto> {
  const payment = await PaymentModel.findById(paymentId).exec();

  if (payment === null) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Pagamento não encontrado.');
  }

  if (!canTransitionPaymentStatus(payment.status, nextStatus)) {
    throw new AppError(
      409,
      'INVALID_PAYMENT_TRANSITION',
      `O pagamento não pode transitar de "${payment.status}" para "${nextStatus}".`,
    );
  }

  const update: { status: PaymentStatus; providerTransactionId?: string } = {
    status: nextStatus,
  };

  if (options.providerTransactionId !== undefined) {
    update.providerTransactionId = options.providerTransactionId;
  }

  // Protege contra transições concorrentes usando o status que foi validado.
  const updated = await PaymentModel.findOneAndUpdate(
    { _id: payment._id, status: payment.status },
    { $set: update },
    { returnDocument: 'after', runValidators: true },
  ).exec();

  if (updated === null) {
    throw new AppError(
      409,
      'PAYMENT_STATE_CHANGED',
      'O status do pagamento mudou antes que a transição pudesse ser aplicada.',
    );
  }

  return toPaymentDto(updated);
}
