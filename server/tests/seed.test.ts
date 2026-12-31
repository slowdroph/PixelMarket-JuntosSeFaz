import { describe, expect, it } from 'vitest';
import { OrderModel } from '../src/modules/orders/order.model.js';
import { PaymentModel } from '../src/modules/payments/payment.model.js';
import {
  INITIAL_PRODUCTS,
  seedProducts,
} from '../src/modules/products/product.seed.js';
import { ProductModel } from '../src/modules/products/product.model.js';

describe('product seed', () => {
  it('inserts at least four complete products and is safe to run repeatedly', async () => {
    expect(INITIAL_PRODUCTS.length).toBeGreaterThanOrEqual(4);

    const firstRun = await seedProducts();
    expect(firstRun).toEqual({
      inserted: INITIAL_PRODUCTS.length,
      skipped: 0,
      total: INITIAL_PRODUCTS.length,
    });

    const secondRun = await seedProducts();
    expect(secondRun).toEqual({
      inserted: 0,
      skipped: INITIAL_PRODUCTS.length,
      total: INITIAL_PRODUCTS.length,
    });

    const products = await ProductModel.find().sort({ slug: 1 }).exec();
    expect(products).toHaveLength(INITIAL_PRODUCTS.length);

    for (const product of products) {
      expect(product.name.length).toBeGreaterThan(0);
      expect(product.slug.length).toBeGreaterThan(0);
      expect(product.description.length).toBeGreaterThan(0);
      expect(Number.isInteger(product.price)).toBe(true);
      expect(product.price).toBeGreaterThan(0);
      expect(product.currency).toBe('BRL');
      expect(product.imageUrl).toMatch(/^https:\/\//);
      expect(product.category.length).toBeGreaterThan(0);
      expect(product.isActive).toBe(true);
      expect(product.createdAt).toBeInstanceOf(Date);
      expect(product.updatedAt).toBeInstanceOf(Date);
    }
  });
});

describe('MongoDB indexes', () => {
  it('defines the product and payment indexes required by the domain', async () => {
    const productIndexes = await ProductModel.collection.indexes();
    expect(
      productIndexes.find((index) => index.name === 'unique_product_slug'),
    ).toMatchObject({ unique: true, key: { slug: 1 } });
    expect(
      productIndexes.find(
        (index) => index.name === 'active_products_by_created_at',
      ),
    ).toMatchObject({ key: { isActive: 1, createdAt: -1, _id: -1 } });

    const orderIndexes = await OrderModel.collection.indexes();
    expect(
      orderIndexes.find(
        (index) => index.name === 'orders_by_product_created_at',
      ),
    ).toMatchObject({ key: { product: 1, createdAt: -1 } });

    const paymentIndexes = await PaymentModel.collection.indexes();
    expect(
      paymentIndexes.find(
        (index) => index.name === 'one_active_payment_per_order',
      ),
    ).toMatchObject({
      unique: true,
      key: { order: 1 },
      partialFilterExpression: {
        status: { $in: ['pending', 'processing', 'approved'] },
      },
    });
    expect(
      paymentIndexes.find(
        (index) => index.name === 'unique_provider_transaction',
      ),
    ).toMatchObject({
      unique: true,
      key: { provider: 1, providerTransactionId: 1 },
    });
  });
});
