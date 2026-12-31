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
    message: 'The payment provider rejected the integration credentials.',
  },
  PROVIDER_REQUEST_REJECTED: {
    statusCode: 502,
    message: 'The payment provider rejected the payment request.',
  },
  PROVIDER_RATE_LIMITED: {
    statusCode: 503,
    message:
      'The payment provider is receiving too many requests. Please try again shortly.',
  },
  PROVIDER_UNAVAILABLE: {
    statusCode: 503,
    message:
      'The payment provider is temporarily unavailable. Please try again shortly.',
  },
  PROVIDER_TIMEOUT: {
    statusCode: 504,
    message: 'The payment provider did not respond in time. Please try again.',
  },
  PROVIDER_INVALID_RESPONSE: {
    statusCode: 502,
    message: 'The payment provider returned an invalid response.',
  },
  PROVIDER_UNKNOWN_STATUS: {
    statusCode: 502,
    message: 'The payment provider returned an unrecognized payment status.',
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
      'The payment provider returned an unrecognized payment status.',
    );
  }

  const parsed = providerResultSchema.safeParse(candidate);

  if (!parsed.success) {
    throw providerResultError(
      provider,
      'PROVIDER_INVALID_RESPONSE',
      'The payment provider returned malformed payment data.',
    );
  }

  const data = parsed.data;

  return {
    providerTransactionId: data.providerTransactionId,
    status: data.status,
    providerEnvironment: data.providerEnvironment,
    simulated: data.simulated,
    // Only pending payments keep instructions, and staging/mock instructions
    // are never payable.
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
    'The payment provider could not start the payment. Please try again.',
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
      'Order is not eligible for payment.',
    );
  }
}

async function markPaymentFailedAfterProviderError(
  paymentId: string,
): Promise<void> {
  try {
    await transitionPaymentStatus(paymentId, 'failed');
  } catch (transitionError: unknown) {
    // The payment may already be terminal because of a concurrent update.
    // Keep the original provider error as the API response.
    const reason =
      transitionError instanceof Error ? transitionError.name : 'unknown';
    console.error(
      `Could not mark payment ${paymentId} as failed after a provider error (${reason}).`,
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

  // Provider data is attached while the freshly created payment is still
  // pending. Status changes afterwards only go through transitionPaymentStatus.
  const updated = await PaymentModel.findOneAndUpdate(
    { _id: paymentId, status: 'pending' },
    update,
    { returnDocument: 'after', runValidators: true },
  ).exec();

  if (updated === null) {
    throw new AppError(
      409,
      'PAYMENT_STATE_CHANGED',
      'Payment status changed before the provider result could be stored.',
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
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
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
      'An active payment already exists for this order.',
    );
  }

  let payment: PaymentDocument;

  try {
    // Amount, currency, provider and initial status are derived from trusted
    // data only. The client only chooses the order.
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
        'An active payment already exists for this order.',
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

    // pending -> approved/rejected is not a valid transition. Route those
    // results through the trusted intermediate "processing" state instead.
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
        'The payment provider returned a transaction that is already recorded.',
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
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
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
 * Trusted backend-only transition entry point. There is intentionally no HTTP
 * route that calls this function, so clients cannot approve payments.
 */
export async function transitionPaymentStatus(
  paymentId: string,
  nextStatus: PaymentStatus,
  options: TransitionPaymentOptions = {},
): Promise<PaymentDto> {
  const payment = await PaymentModel.findById(paymentId).exec();

  if (payment === null) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
  }

  if (!canTransitionPaymentStatus(payment.status, nextStatus)) {
    throw new AppError(
      409,
      'INVALID_PAYMENT_TRANSITION',
      `Payment cannot transition from "${payment.status}" to "${nextStatus}".`,
    );
  }

  const update: { status: PaymentStatus; providerTransactionId?: string } = {
    status: nextStatus,
  };

  if (options.providerTransactionId !== undefined) {
    update.providerTransactionId = options.providerTransactionId;
  }

  // Guard against concurrent transitions using the status we validated.
  const updated = await PaymentModel.findOneAndUpdate(
    { _id: payment._id, status: payment.status },
    { $set: update },
    { returnDocument: 'after', runValidators: true },
  ).exec();

  if (updated === null) {
    throw new AppError(
      409,
      'PAYMENT_STATE_CHANGED',
      'Payment status changed before the transition could be applied.',
    );
  }

  return toPaymentDto(updated);
}
