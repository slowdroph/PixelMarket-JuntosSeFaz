import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import {
  errorResponseSchema,
  parseBody,
  productListResponseSchema,
  productResponseSchema,
} from './api-schemas.js';
import { createTestProduct } from './helpers.js';

describe('GET /api/products', () => {
  it('lists active products and hides inactive ones', async () => {
    const firstActive = await createTestProduct({
      name: 'First Active Product',
      price: 1900,
    });
    const secondActive = await createTestProduct({
      name: 'Second Active Product',
      price: 4900,
    });
    const inactive = await createTestProduct({
      name: 'Hidden Product',
      isActive: false,
    });

    const response = await request(app).get('/api/products').expect(200);
    const body = parseBody(productListResponseSchema, response);

    expect(body.data).toHaveLength(2);
    expect(body.data.map((product) => product.id).sort()).toEqual(
      [firstActive._id.toString(), secondActive._id.toString()].sort(),
    );
    expect(body.data.every((product) => product.isActive)).toBe(true);
    expect(body.data.some((product) => product.id === inactive._id.toString())).toBe(
      false,
    );
  });

  it('returns an empty list when no active products exist', async () => {
    const response = await request(app).get('/api/products').expect(200);
    const body = parseBody(productListResponseSchema, response);

    expect(body.data).toEqual([]);
  });
});

describe('GET /api/products/:id', () => {
  it('returns an active product with its public fields', async () => {
    const product = await createTestProduct({
      name: 'Creator UI Kit',
      slug: 'creator-ui-kit',
      description: 'A useful digital product.',
      price: 4900,
      currency: 'USD',
      category: 'UI Kits & Templates',
    });

    const response = await request(app)
      .get(`/api/products/${product._id.toString()}`)
      .expect(200);
    const body = parseBody(productResponseSchema, response);

    expect(body.data).toMatchObject({
      id: product._id.toString(),
      name: 'Creator UI Kit',
      slug: 'creator-ui-kit',
      description: 'A useful digital product.',
      price: 4900,
      currency: 'USD',
      category: 'UI Kits & Templates',
      isActive: true,
    });
  });

  it('returns 404 for an inactive product', async () => {
    const product = await createTestProduct({ isActive: false });

    const response = await request(app)
      .get(`/api/products/${product._id.toString()}`)
      .expect(404);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it('returns 404 for a valid identifier that does not exist', async () => {
    const missingId = new Types.ObjectId().toString();

    const response = await request(app)
      .get(`/api/products/${missingId}`)
      .expect(404);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it('returns 400 for an invalid product identifier', async () => {
    const response = await request(app)
      .get('/api/products/not-a-valid-object-id')
      .expect(400);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details?.[0]?.path).toBe('params.id');
  });
});
