import {
  Schema,
  model,
  type HydratedDocument,
  type Types,
} from 'mongoose';
import { CURRENCY_PATTERN } from '../../common/validation.js';
import {
  ACTIVE_PAYMENT_STATUSES,
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  type PaymentProviderName,
  type PaymentStatus,
} from './payment.types.js';

export interface Payment {
  order: Types.ObjectId;
  provider: PaymentProviderName;
  providerTransactionId?: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<Payment>(
  {
    order: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    provider: {
      type: String,
      required: true,
      enum: [...PAYMENT_PROVIDERS],
      trim: true,
      lowercase: true,
    },
    providerTransactionId: {
      type: String,
      trim: true,
      maxlength: 255,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'amount must be an integer number of cents',
      },
    },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: [CURRENCY_PATTERN, 'currency must be a 3-letter ISO code'],
    },
    status: {
      type: String,
      required: true,
      enum: [...PAYMENT_STATUSES],
      default: 'pending',
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: 'payments',
    autoCreate: false,
    autoIndex: false,
  },
);

// At most one non-terminal/approved payment may exist for an order.
paymentSchema.index(
  { order: 1 },
  {
    unique: true,
    name: 'one_active_payment_per_order',
    partialFilterExpression: {
      status: { $in: [...ACTIVE_PAYMENT_STATUSES] },
    },
  },
);

// A provider transaction may only be attached to one payment.
paymentSchema.index(
  { provider: 1, providerTransactionId: 1 },
  {
    unique: true,
    name: 'unique_provider_transaction',
    partialFilterExpression: {
      providerTransactionId: { $type: 'string' },
    },
  },
);

paymentSchema.index(
  { order: 1, createdAt: -1 },
  { name: 'payments_by_order_created_at' },
);

export type PaymentDocument = HydratedDocument<Payment>;

export const PaymentModel = model<Payment>('Payment', paymentSchema);
