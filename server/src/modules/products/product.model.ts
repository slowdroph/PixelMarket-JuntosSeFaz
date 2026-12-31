import { Schema, model, type HydratedDocument } from 'mongoose';
import { CURRENCY_PATTERN } from '../../common/validation.js';

export interface Product {
  name: string;
  slug: string;
  description: string;
  price: number;
  currency: string;
  imageUrl: string;
  category: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<Product>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 180,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'price deve ser um número inteiro de centavos',
      },
    },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: [CURRENCY_PATTERN, 'currency deve ser um código ISO de 3 letras'],
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: 'products',
    autoCreate: false,
    autoIndex: false,
  },
);

productSchema.index({ slug: 1 }, { unique: true, name: 'unique_product_slug' });
productSchema.index(
  { isActive: 1, createdAt: -1, _id: -1 },
  { name: 'active_products_by_created_at' },
);

export type ProductDocument = HydratedDocument<Product>;

export const ProductModel = model<Product>('Product', productSchema);
