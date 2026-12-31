import { AppError } from '../../common/errors.js';
import { OrderModel } from '../orders/order.model.js';
import { PaymentModel, type PaymentDocument } from './payment.model.js';
import type { CreatePaymentInput } from './payment.schemas.js';
import {
  ACTIVE_PAYMENT_STATUSES,
  canTransitionPaymentStatus,
  type PaymentProviderName,
  type PaymentStatus,
} from './payment.types.js';

export interface PaymentDto {
  id: string;
  orderId: string;
  provider: PaymentProviderName;
  providerTransactionId: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TransitionPaymentOptions {
  providerTransactionId?: string;
}

export function toPaymentDto(payment: PaymentDocument): PaymentDto {
  return {
    id: payment._id.toString(),
    orderId: payment.order.toString(),
    provider: payment.provider,
    providerTransactionId: payment.providerTransactionId ?? null,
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

export async function createPayment(
  input: CreatePaymentInput,
): Promise<PaymentDto> {
  const order = await OrderModel.findById(input.orderId).exec();

  if (order === null) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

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

  try {
    // Amount, currency and initial status are derived from trusted data only.
    const payment = await PaymentModel.create({
      order: order._id,
      provider: input.provider,
      amount: order.totalAmount,
      currency: order.currency,
      status: 'pending',
    });

    return toPaymentDto(payment);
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
