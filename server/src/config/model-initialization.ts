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
 * Collections e índices são criados explicitamente depois que o banco de dados
 * se conecta. Os models desativam a criação automática para que importá-los
 * nunca acesse um banco desconectado (por exemplo, em testes ou antes da inicialização).
 */
export async function initializeModels(): Promise<void> {
  await Promise.all([
    initializeModel(ProductModel),
    initializeModel(OrderModel),
    initializeModel(PaymentModel),
  ]);
}
