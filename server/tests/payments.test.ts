import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { app } from '../src/app.js';
import { PaymentModel } from '../src/modules/payments/payment.model.js';
import {
  transitionPaymentStatus,
} from '../src/modules/payments/payment.service.js';
import {
  PAYMENT_STATUSES,
  canTransitionPaymentStatus,
  type PaymentStatus,
} from '../src/modules/payments/payment.types.js';
import {
  errorResponseSchema,
  orderResponseSchema,
  parseBody,
  paymentListResponseSchema,
  paymentResponseSchema,
} from './api-schemas.js';
import { createTestProduct } from './helpers.js';

type OrderBody = z.infer<typeof orderResponseSchema>['data'];
type PaymentBody = z.infer<typeof paymentResponseSchema>['data'];

async function createOrderForPayment(
  price = 2500,
  quantity = 2,
): Promise<OrderBody> {
  const product = await createTestProduct({ price, currency: 'USD' });
  const response = await request(app)
    .post('/api/orders')
    .send({
      customerName: 'Grace Hopper',
      customerEmail: 'grace@example.com',
      productId: product._id.toString(),
      quantity,
    })
    .expect(201);

  return parseBody(orderResponseSchema, response).data;
}

async function createPendingPayment(orderId: string): Promise<PaymentBody> {
  const response = await request(app)
    .post('/api/payments')
    .send({ orderId })
    .expect(201);

  return parseBody(paymentResponseSchema, response).data;
}

describe('payment status transition rules', () => {
  const expectedTransitions: Record<PaymentStatus, readonly PaymentStatus[]> = {
    pending: ['processing', 'cancelled', 'failed'],
    processing: ['approved', 'rejected', 'cancelled', 'failed'],
    approved: [],
    rejected: [],
    cancelled: [],
    failed: [],
  };

  it('allows only the documented state transitions', () => {
    for (const from of PAYMENT_STATUSES) {
      for (const to of PAYMENT_STATUSES) {
        expect(canTransitionPaymentStatus(from, to)).toBe(
          expectedTransitions[from].includes(to),
        );
      }
    }

    expect(canTransitionPaymentStatus('pending', 'processing')).toBe(true);
    expect(canTransitionPaymentStatus('processing', 'approved')).toBe(true);
    expect(canTransitionPaymentStatus('pending', 'approved')).toBe(false);
    expect(canTransitionPaymentStatus('approved', 'cancelled')).toBe(false);
    expect(canTransitionPaymentStatus('failed', 'processing')).toBe(false);
  });
});

describe('POST /api/payments', () => {
  it('creates a payment using the order amount, currency and configured mock provider', async () => {
    const order = await createOrderForPayment(3333, 3);

    const response = await request(app)
      .post('/api/payments')
      .send({ orderId: order.id })
      .expect(201);
    const payment = parseBody(paymentResponseSchema, response).data;

    expect(payment).toMatchObject({
      orderId: order.id,
      provider: 'mock',
      providerTransactionId: `mock_${payment.id}`,
      providerEnvironment: 'mock',
      simulated: true,
      instructions: {
        method: 'pix',
        code: `MOCK_PIX_NOT_PAYABLE_${payment.id}`,
        payable: false,
      },
      amount: 9999,
      currency: 'USD',
      status: 'pending',
    });

    const getResponse = await request(app)
      .get(`/api/payments/${payment.id}`)
      .expect(200);
    const fetched = parseBody(paymentResponseSchema, getResponse).data;

    expect(fetched).toEqual(payment);

    const listResponse = await request(app)
      .get('/api/payments')
      .query({ orderId: order.id })
      .expect(200);
    const listed = parseBody(paymentListResponseSchema, listResponse).data;

    expect(listed).toEqual([payment]);
  });

  it('uses the server-configured mock provider and never auto-approves', async () => {
    const order = await createOrderForPayment();

    const payment = await createPendingPayment(order.id);

    expect(payment.provider).toBe('mock');
    expect(payment.providerEnvironment).toBe('mock');
    expect(payment.simulated).toBe(true);
    expect(payment.status).toBe('pending');
    expect(payment.instructions?.payable).toBe(false);
  });

  const forbiddenFields: ReadonlyArray<readonly [string, Record<string, unknown>]> =
    [
      ['status', { status: 'approved' }],
      ['amount', { amount: 1 }],
      ['currency', { currency: 'EUR' }],
      ['providerTransactionId', { providerTransactionId: 'client-txn' }],
      ['provider', { provider: 'manual' }],
      ['providerEnvironment', { providerEnvironment: 'staging' }],
      ['instructions', { instructions: { method: 'pix', code: 'x' } }],
    ];

  it.each(forbiddenFields)(
    'rejects a client-supplied %s field',
    async (_field, extraFields) => {
      const order = await createOrderForPayment();

      const response = await request(app)
        .post('/api/payments')
        .send({ orderId: order.id, ...extraFields })
        .expect(400);
      const body = parseBody(errorResponseSchema, response);

      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(await PaymentModel.countDocuments()).toBe(0);
    },
  );

  it('rejects an unsupported provider payload', async () => {
    const order = await createOrderForPayment();

    const response = await request(app)
      .post('/api/payments')
      .send({ orderId: order.id, provider: 'stripe' })
      .expect(400);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(await PaymentModel.countDocuments()).toBe(0);
  });

  it('rejects an order whose total is not eligible for payment', async () => {
    const order = await createOrderForPayment(0, 1);

    const response = await request(app)
      .post('/api/payments')
      .send({ orderId: order.id })
      .expect(409);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('ORDER_NOT_ELIGIBLE');
    expect(await PaymentModel.countDocuments()).toBe(0);
  });

  it('returns 400 for an invalid order identifier', async () => {
    const response = await request(app)
      .post('/api/payments')
      .send({ orderId: 'not-an-object-id' })
      .expect(400);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details?.[0]?.path).toBe('body.orderId');
  });

  it('returns 404 when the order does not exist', async () => {
    const response = await request(app)
      .post('/api/payments')
      .send({ orderId: new Types.ObjectId().toString() })
      .expect(404);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('ORDER_NOT_FOUND');
  });

  it('rejects a duplicate active payment and enforces it with a unique index', async () => {
    const order = await createOrderForPayment();
    const payment = await createPendingPayment(order.id);

    const duplicateResponse = await request(app)
      .post('/api/payments')
      .send({ orderId: order.id })
      .expect(409);
    const duplicateBody = parseBody(errorResponseSchema, duplicateResponse);

    expect(duplicateBody.error.code).toBe('PAYMENT_ALREADY_EXISTS');
    expect(await PaymentModel.countDocuments()).toBe(1);

    await expect(
      PaymentModel.create({
        order: order.id,
        provider: 'mock',
        amount: order.totalAmount,
        currency: order.currency,
        status: 'pending',
      }),
    ).rejects.toMatchObject({ code: 11000 });

    expect(payment.status).toBe('pending');
  });

  it('allows a new payment attempt after a payment reaches a terminal status', async () => {
    const order = await createOrderForPayment();
    const firstPayment = await createPendingPayment(order.id);
    const failedPayment = await transitionPaymentStatus(firstPayment.id, 'failed');

    expect(failedPayment.status).toBe('failed');

    const secondResponse = await request(app)
      .post('/api/payments')
      .send({ orderId: order.id })
      .expect(201);
    const secondPayment = parseBody(paymentResponseSchema, secondResponse).data;

    expect(secondPayment.id).not.toBe(firstPayment.id);
    expect(secondPayment.status).toBe('pending');
    expect(await PaymentModel.countDocuments()).toBe(2);
  });
});

describe('GET /api/payments?orderId=', () => {
  it('lists payment attempts for one order, newest first', async () => {
    const order = await createOrderForPayment(1200, 1);
    const firstPayment = await createPendingPayment(order.id);
    await transitionPaymentStatus(firstPayment.id, 'failed');
    const secondPayment = await createPendingPayment(order.id);

    const response = await request(app)
      .get('/api/payments')
      .query({ orderId: order.id })
      .expect(200);
    const body = parseBody(paymentListResponseSchema, response);

    expect(body.data).toHaveLength(2);
    expect(body.data[0]?.id).toBe(secondPayment.id);
    expect(body.data[1]?.id).toBe(firstPayment.id);
    expect(body.data.every((payment) => payment.orderId === order.id)).toBe(
      true,
    );
  });

  it('returns an empty list when the order has no payments', async () => {
    const order = await createOrderForPayment();

    const response = await request(app)
      .get('/api/payments')
      .query({ orderId: order.id })
      .expect(200);
    const body = parseBody(paymentListResponseSchema, response);

    expect(body.data).toEqual([]);
  });

  it('validates the required orderId query parameter', async () => {
    const missingResponse = await request(app).get('/api/payments').expect(400);
    const missingBody = parseBody(errorResponseSchema, missingResponse);

    expect(missingBody.error.code).toBe('VALIDATION_ERROR');
    expect(missingBody.error.details?.[0]?.path).toBe('query.orderId');

    const invalidResponse = await request(app)
      .get('/api/payments')
      .query({ orderId: 'not-an-object-id' })
      .expect(400);
    const invalidBody = parseBody(errorResponseSchema, invalidResponse);

    expect(invalidBody.error.code).toBe('VALIDATION_ERROR');
    expect(invalidBody.error.details?.[0]?.path).toBe('query.orderId');
  });
});

describe('public payment approval attempts', () => {
  it('does not expose any public endpoint that can approve a payment', async () => {
    const order = await createOrderForPayment();
    const payment = await createPendingPayment(order.id);

    const patchResponse = await request(app)
      .patch(`/api/payments/${payment.id}`)
      .send({ status: 'approved' })
      .expect(404);
    expect(parseBody(errorResponseSchema, patchResponse).error.code).toBe(
      'ROUTE_NOT_FOUND',
    );

    const approveResponse = await request(app)
      .post(`/api/payments/${payment.id}/approve`)
      .send({})
      .expect(404);
    expect(parseBody(errorResponseSchema, approveResponse).error.code).toBe(
      'ROUTE_NOT_FOUND',
    );

    const statusResponse = await request(app)
      .put(`/api/payments/${payment.id}/status`)
      .send({ status: 'approved' })
      .expect(404);
    expect(parseBody(errorResponseSchema, statusResponse).error.code).toBe(
      'ROUTE_NOT_FOUND',
    );

    const getResponse = await request(app)
      .get(`/api/payments/${payment.id}`)
      .expect(200);
    const persisted = parseBody(paymentResponseSchema, getResponse).data;

    expect(persisted.status).toBe('pending');
  });

  it('rejects a direct approval request in the create payload', async () => {
    const order = await createOrderForPayment();

    const response = await request(app)
      .post('/api/payments')
      .send({ orderId: order.id, status: 'approved' })
      .expect(400);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(await PaymentModel.countDocuments()).toBe(0);
  });
});

describe('trusted payment status transitions', () => {
  it('supports pending -> processing -> approved and blocks terminal changes', async () => {
    const order = await createOrderForPayment();
    const payment = await createPendingPayment(order.id);

    const processing = await transitionPaymentStatus(payment.id, 'processing', {
      providerTransactionId: 'txn_trusted_001',
    });

    expect(processing.status).toBe('processing');
    expect(processing.providerTransactionId).toBe('txn_trusted_001');

    const approved = await transitionPaymentStatus(payment.id, 'approved');

    expect(approved.status).toBe('approved');
    expect(approved.providerTransactionId).toBe('txn_trusted_001');

    await expect(
      transitionPaymentStatus(payment.id, 'cancelled'),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INVALID_PAYMENT_TRANSITION',
    });
    await expect(
      transitionPaymentStatus(payment.id, 'processing'),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INVALID_PAYMENT_TRANSITION',
    });
  });

  it('does not allow skipping processing from pending to approved', async () => {
    const order = await createOrderForPayment();
    const payment = await createPendingPayment(order.id);

    await expect(
      transitionPaymentStatus(payment.id, 'approved'),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INVALID_PAYMENT_TRANSITION',
    });

    const storedPayment = await PaymentModel.findById(payment.id).exec();
    expect(storedPayment?.status).toBe('pending');
  });

  it('returns a not-found error for an unknown payment', async () => {
    await expect(
      transitionPaymentStatus(
        new Types.ObjectId().toString(),
        'processing',
      ),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'PAYMENT_NOT_FOUND',
    });
  });
});

describe('GET /api/payments/:id', () => {
  it('serializes legacy manual payments with safe default provider metadata', async () => {
    const order = await createOrderForPayment();
    const legacyPayment = await PaymentModel.create({
      order: order.id,
      provider: 'manual',
      amount: order.totalAmount,
      currency: order.currency,
      status: 'pending',
    });

    const response = await request(app)
      .get(`/api/payments/${legacyPayment._id.toString()}`)
      .expect(200);
    const payment = parseBody(paymentResponseSchema, response).data;

    expect(payment).toMatchObject({
      provider: 'manual',
      providerTransactionId: null,
      providerEnvironment: null,
      simulated: false,
      instructions: null,
      status: 'pending',
    });
  });

  it('returns 400 for an invalid identifier and 404 for a missing payment', async () => {
    const invalidResponse = await request(app)
      .get('/api/payments/not-an-object-id')
      .expect(400);
    expect(parseBody(errorResponseSchema, invalidResponse).error.code).toBe(
      'VALIDATION_ERROR',
    );

    const missingResponse = await request(app)
      .get(`/api/payments/${new Types.ObjectId().toString()}`)
      .expect(404);
    expect(parseBody(errorResponseSchema, missingResponse).error.code).toBe(
      'PAYMENT_NOT_FOUND',
    );
  });
});
