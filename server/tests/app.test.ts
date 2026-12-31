import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import {
  connectDatabase,
  disconnectDatabase,
} from '../src/config/database.js';
import { env } from '../src/config/env.js';
import {
  errorResponseSchema,
  healthResponseSchema,
  openApiDocumentSchema,
  parseBody,
  readinessResponseSchema,
} from './api-schemas.js';

describe('health endpoints', () => {
  it('reports application liveness without requiring database details', async () => {
    const response = await request(app).get('/api/health').expect(200);
    const body = parseBody(healthResponseSchema, response);

    expect(body).toMatchObject({
      status: 'ok',
      service: 'pixelmarket-api',
    });
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });

  it('reports readiness when MongoDB is connected', async () => {
    const response = await request(app).get('/api/health/ready').expect(200);
    const body = parseBody(readinessResponseSchema, response);

    expect(body).toMatchObject({
      status: 'ready',
      database: 'connected',
    });
  });

  it('returns 503 for readiness while disconnected but keeps liveness at 200', async () => {
    await disconnectDatabase();

    try {
      const readinessResponse = await request(app)
        .get('/api/health/ready')
        .expect(503);
      const readiness = parseBody(readinessResponseSchema, readinessResponse);

      expect(readiness).toMatchObject({
        status: 'not_ready',
        database: 'disconnected',
      });

      const livenessResponse = await request(app)
        .get('/api/health')
        .expect(200);
      const liveness = parseBody(healthResponseSchema, livenessResponse);

      expect(liveness.status).toBe('ok');
    } finally {
      await connectDatabase(env.MONGODB_URI);
    }
  });
});

describe('documentation endpoints', () => {
  it('serves the OpenAPI document', async () => {
    const response = await request(app)
      .get('/api/openapi.json')
      .expect('Content-Type', /json/)
      .expect(200);

    const document = parseBody(openApiDocumentSchema, response);

    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/api/health',
        '/api/health/ready',
        '/api/products',
        '/api/products/{id}',
        '/api/orders',
        '/api/orders/{id}',
        '/api/payments',
        '/api/payments/{id}',
      ]),
    );
  });

  it('serves the Swagger UI', async () => {
    const response = await request(app)
      .get('/api/docs/')
      .expect('Content-Type', /html/)
      .expect(200);

    expect(response.text).toContain('Documentação da API do PixelMarket');
  });
});

describe('CORS configuration', () => {
  it('allows the configured storefront origin for preflight and API requests', async () => {
    const preflight = await request(app)
      .options('/api/orders')
      .set('Origin', env.CORS_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type')
      .expect(204);

    expect(preflight.headers['access-control-allow-origin']).toBe(
      env.CORS_ORIGIN,
    );
    expect(preflight.headers['access-control-allow-methods']).toContain('POST');

    const response = await request(app)
      .get('/api/products')
      .set('Origin', env.CORS_ORIGIN)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(
      env.CORS_ORIGIN,
    );
  });

  it('does not grant access to unconfigured origins', async () => {
    const response = await request(app)
      .get('/api/products')
      .set('Origin', 'https://not-the-storefront.example')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('error handling', () => {
  it('returns a consistent error response for unknown routes', async () => {
    const response = await request(app)
      .get('/api/does-not-exist')
      .expect(404);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(body.error.message).not.toContain(' at ');
  });

  it('returns a 400 error response for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/orders')
      .set('Content-Type', 'application/json')
      .send('{"customerName":')
      .expect(400);
    const body = parseBody(errorResponseSchema, response);

    expect(body.error).toEqual({
      code: 'INVALID_JSON',
      message: 'O corpo da requisição contém JSON inválido.',
    });
  });
});
