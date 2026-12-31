import {
  Schema,
  model,
  type HydratedDocument,
  type Types,
} from 'mongoose';
import { CURRENCY_PATTERN } from '../../common/validation.js';
import {
  ACTIVE_PAYMENT_STATUSES,
  PAYMENT_INSTRUCTION_METHODS,
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  PROVIDER_ENVIRONMENTS,
  type PaymentInstructions,
  type PaymentProviderName,
  type PaymentStatus,
  type ProviderEnvironment,
} from './payment.types.js';

export interface Payment {
  order: Types.ObjectId;
  provider: PaymentProviderName;
  providerTransactionId?: string;
  providerEnvironment?: ProviderEnvironment;
  simulated?: boolean;
  instructions?: PaymentInstructions;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const paymentInstructionsSchema = new Schema<PaymentInstructions>(
  {
    method: {
      type: String,
      required: true,
      enum: [...PAYMENT_INSTRUCTION_METHODS],
    },
    code: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4096,
    },
    payable: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { _id: false },
);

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
    providerEnvironment: {
      type: String,
      enum: [...PROVIDER_ENVIRONMENTS],
    },
    simulated: {
      type: Boolean,
    },
    instructions: {
      type: paymentInstructionsSchema,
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
