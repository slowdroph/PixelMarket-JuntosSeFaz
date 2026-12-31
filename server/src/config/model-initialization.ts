import { OrderModel } from '../modules/orders/order.model.js';
import { PaymentModel } from '../modules/payments/payment.model.js';
import { ProductModel } from '../modules/products/product.model.js';

interface InitializableModel {
  createCollection(): Promise<unknown>;
  ensureIndexes(): Promise<unknown>;
}

async function initializeModel(model: InitializableModel): Promise<void> {
  await model.createCollection();
  await model.ensureIndexes();
}

/**
 * Collections and indexes are created explicitly after the database connects.
 * Models disable automatic creation so importing them never touches a
 * disconnected database (for example during tests or before startup).
 */
export async function initializeModels(): Promise<void> {
  await Promise.all([
    initializeModel(ProductModel),
    initializeModel(OrderModel),
    initializeModel(PaymentModel),
  ]);
}
