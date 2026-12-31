import {
  Schema,
  model,
  type HydratedDocument,
  type Types,
} from 'mongoose';
import { CURRENCY_PATTERN } from '../../common/validation.js';

export const ORDER_STATUSES = ['pending'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  customerName: string;
  customerEmail: string;
  product: Types.ObjectId;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  currency: string;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<Order>(
  {
    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    customerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 1000,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'quantity deve ser um número inteiro',
      },
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'unitPrice deve ser um número inteiro de centavos',
      },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'totalAmount deve ser um número inteiro de centavos',
      },
    },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: [CURRENCY_PATTERN, 'currency deve ser um código ISO de 3 letras'],
    },
    status: {
      type: String,
      required: true,
      enum: [...ORDER_STATUSES],
      default: 'pending',
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: 'orders',
    autoCreate: false,
    autoIndex: false,
  },
);

orderSchema.index(
  { product: 1, createdAt: -1 },
  { name: 'orders_by_product_created_at' },
);
orderSchema.index(
  { status: 1, createdAt: -1 },
  { name: 'orders_by_status_created_at' },
);

export type OrderDocument = HydratedDocument<Order>;

export const OrderModel = model<Order>('Order', orderSchema);
