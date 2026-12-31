import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { OrderModel } from '../src/modules/orders/order.model.js';
import {
  errorResponseSchema,
  orderResponseSchema,
  parseBody,
  publicOrderResponseSchema,
} from './api-schemas.js';
import { createTestProduct } from './helpers.js';

function validOrderPayload(
  productId: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    customerName: 'Ada Lovelace',
    customerEmail: 'ada@example.com',
    productId,
    quantity: 2,
    ...overrides,
  };
}

describe('POST /api/orders', () => {
  it('creates a pending order using product price data from MongoDB', async () => {
    const product = await createTestProduct({ price: 4999, currency: 'USD' });

    const response = await request(app)
      .post('/api/orders')
      .send(
        validOrderPayload(product._id.toString(), {
          customerEmail: '  ADA@Example.com ',
          quantity: 3,
        }),
      )
      .expect(201);
    const body = parseBody(orderResponseSchema, response);

    expect(body.data).toMatchObject({
      customerName: 'Ada Lovelace',
      customerEmail: 'ada@example.com',
      productId: product._id.toString(),
      quantity: 3,
      unitPrice: 4999,
      totalAmount: 14997,
      currency: 'USD',
      status: 'pending',
    });

    const storedOrder = await OrderModel.findById(body.data.id).exec();
    expect(storedOrder).not.toBeNull();
    expect(storedOrder?.totalAmount).toBe(14997);
  });

  it('rejects client-supplied price, total, currency and status fields', async () => {
    const product = await createTestProduct({ price: 2500, currency: 'USD' });

    const response = await request(app)
      .post('/api/orders')
      .send(
        validOrderPayload(product._id.toString(), {
          unitPrice: 1,
          totalAmount: 1,
          currency: 'EUR',
          status: 'paid',
        }),
      )
      .expect(400);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(await OrderModel.countDocuments()).toBe(0);
  });

  it('never trusts a frontend-supplied total when only financial fields are added', async () => {
    const product = await createTestProduct({ price: 2500, currency: 'USD' });

    const response = await request(app)
      .post('/api/orders')
      .send(
        validOrderPayload(product._id.toString(), {
          totalAmount: 1,
        }),
      )
      .expect(400);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(await OrderModel.countDocuments()).toBe(0);
  });

  const invalidCustomerCases: ReadonlyArray<
    readonly [string, (productId: string) => Record<string, unknown>]
  > = [
    [
      'a too-short customer name',
      (productId) => validOrderPayload(productId, { customerName: 'A' }),
    ],
    [
      'an invalid customer email',
      (productId) => validOrderPayload(productId, { customerEmail: 'not-an-email' }),
    ],
    [
      'a missing customer email',
      (productId) => {
        const payload = validOrderPayload(productId);
        delete payload.customerEmail;
        return payload;
      },
    ],
    [
      'a zero quantity',
      (productId) => validOrderPayload(productId, { quantity: 0 }),
    ],
    [
      'a fractional quantity',
      (productId) => validOrderPayload(productId, { quantity: 1.5 }),
    ],
    [
      'a string quantity',
      (productId) => validOrderPayload(productId, { quantity: '2' }),
    ],
    [
      'an invalid product identifier',
      () => validOrderPayload('not-an-object-id'),
    ],
  ];

  it.each(invalidCustomerCases)(
    'rejects %s with a validation error',
    async (_name, buildPayload) => {
      const product = await createTestProduct();

      const response = await request(app)
        .post('/api/orders')
        .send(buildPayload(product._id.toString()))
        .expect(400);
      const body = parseBody(errorResponseSchema, response);

      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.details?.length).toBeGreaterThan(0);
      expect(await OrderModel.countDocuments()).toBe(0);
    },
  );

  it('returns 404 when the product does not exist', async () => {
    const missingProductId = new Types.ObjectId().toString();

    const response = await request(app)
      .post('/api/orders')
      .send(validOrderPayload(missingProductId))
      .expect(404);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('PRODUCT_NOT_FOUND');
    expect(await OrderModel.countDocuments()).toBe(0);
  });

  it('returns 409 when the product exists but is inactive', async () => {
    const product = await createTestProduct({ isActive: false });

    const response = await request(app)
      .post('/api/orders')
      .send(validOrderPayload(product._id.toString()))
      .expect(409);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('PRODUCT_INACTIVE');
    expect(await OrderModel.countDocuments()).toBe(0);
  });
});

describe('GET /api/orders/:id', () => {
  it('returns the public status view of a persisted order without customer PII', async () => {
    const product = await createTestProduct({ price: 3200 });
    const createResponse = await request(app)
      .post('/api/orders')
      .send(validOrderPayload(product._id.toString(), { quantity: 2 }))
      .expect(201);
    const created = parseBody(orderResponseSchema, createResponse);

    const response = await request(app)
      .get(`/api/orders/${created.data.id}`)
      .expect(200);
    const body = parseBody(publicOrderResponseSchema, response);

    expect(body.data).toEqual({
      id: created.data.id,
      productId: created.data.productId,
      quantity: created.data.quantity,
      unitPrice: created.data.unitPrice,
      totalAmount: created.data.totalAmount,
      currency: created.data.currency,
      status: created.data.status,
      createdAt: created.data.createdAt,
      updatedAt: created.data.updatedAt,
    });
    expect(response.body).not.toHaveProperty('data.customerName');
    expect(response.body).not.toHaveProperty('data.customerEmail');
  });

  it('returns 400 for an invalid order identifier', async () => {
    const response = await request(app)
      .get('/api/orders/invalid-id')
      .expect(400);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details?.[0]?.path).toBe('params.id');
  });

  it('returns 404 for a valid identifier that does not exist', async () => {
    const response = await request(app)
      .get(`/api/orders/${new Types.ObjectId().toString()}`)
      .expect(404);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('ORDER_NOT_FOUND');
  });
});
