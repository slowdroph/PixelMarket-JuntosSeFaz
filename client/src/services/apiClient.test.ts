import { describe, expect, it } from 'vitest';
import { apiFailure, apiSuccess, MockApi } from '../test/http';
import { API_BASE_URL, ApiError, request } from './apiClient';

async function captureApiError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(ApiError);

    if (error instanceof ApiError) {
      return error;
    }
  }

  throw new Error('Expected the request to reject with an ApiError.');
}

describe('apiClient', () => {
  it('uses VITE_API_URL, sends JSON and unwraps the data envelope', async () => {
    const api = new MockApi((requestRecord) => {
      if (requestRecord.method === 'POST') {
        return apiSuccess({ received: requestRecord.body }, 201);
      }

      return apiSuccess({ ok: true });
    });

    await expect(request<{ ok: boolean }>('/api/health')).resolves.toEqual({
      ok: true,
    });
    await expect(
      request<{ received: unknown }>('/api/orders', {
        method: 'POST',
        body: { productId: 'abc' },
      }),
    ).resolves.toEqual({ received: { productId: 'abc' } });

    expect(api.requests[0]).toEqual({
      url: `${API_BASE_URL}/api/health`,
      method: 'GET',
      body: undefined,
    });
    expect(api.requests[1]).toEqual({
      url: `${API_BASE_URL}/api/orders`,
      method: 'POST',
      body: { productId: 'abc' },
    });
  });

  it('maps API error envelopes to ApiError with status, code and details', async () => {
    new MockApi(() =>
      apiFailure(400, 'VALIDATION_ERROR', 'Request validation failed.', [
        { path: 'body.customerEmail', message: 'Invalid email address.' },
      ]),
    );

    const error = await captureApiError(request('/api/orders', { method: 'POST' }));

    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Request validation failed.');
    expect(error.details).toEqual([
      { path: 'body.customerEmail', message: 'Invalid email address.' },
    ]);
  });

  it('maps network failures to a friendly ApiError', async () => {
    new MockApi(() => {
      throw new TypeError('Failed to fetch');
    });

    const error = await captureApiError(request('/api/products'));

    expect(error.status).toBe(0);
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toBe(
      'Não foi possível acessar o PixelMarket. Verifique sua conexão e tente novamente.',
    );
  });

  it('rejects malformed success payloads as an invalid response', async () => {
    new MockApi(
      () =>
        new Response(JSON.stringify({ unexpected: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );

    const error = await captureApiError(request('/api/products'));

    expect(error.status).toBe(200);
    expect(error.code).toBe('INVALID_RESPONSE');
    expect(error.message).toContain('resposta inesperada');
  });
});
