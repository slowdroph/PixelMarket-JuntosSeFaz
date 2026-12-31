import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import {
  connectDatabase,
  disconnectDatabase,
} from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { initializeModels } from '../src/config/model-initialization.js';
import { OrderModel } from '../src/modules/orders/order.model.js';
import { PaymentModel } from '../src/modules/payments/payment.model.js';
import { ProductModel } from '../src/modules/products/product.model.js';

beforeAll(async () => {
  await connectDatabase(env.MONGODB_URI);

  const databaseName = mongoose.connection.name;

  if (env.NODE_ENV !== 'test' || !databaseName.endsWith('_test')) {
    await disconnectDatabase();
    throw new Error(
      `Refusing to run tests against non-test database "${databaseName}". Use an isolated database whose name ends with "_test".`,
    );
  }

  await initializeModels();
});

beforeEach(async () => {
  await Promise.all([
    PaymentModel.deleteMany({}),
    OrderModel.deleteMany({}),
    ProductModel.deleteMany({}),
  ]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) {
    await mongoose.connection.dropDatabase();
  }

  await disconnectDatabase();
});
