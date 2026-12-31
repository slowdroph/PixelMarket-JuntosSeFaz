import { randomUUID } from 'node:crypto';
import {
  ProductModel,
  type Product,
  type ProductDocument,
} from '../src/modules/products/product.model.js';

type ProductOverrides = Partial<Omit<Product, 'createdAt' | 'updatedAt'>>;

export async function createTestProduct(
  overrides: ProductOverrides = {},
): Promise<ProductDocument> {
  return ProductModel.create({
    name: 'Test Product',
    slug: `test-product-${randomUUID()}`,
    description: 'A digital product created for automated tests.',
    price: 2500,
    currency: 'USD',
    imageUrl: 'https://example.com/test-product.png',
    category: 'Test Category',
    isActive: true,
    ...overrides,
  });
}
