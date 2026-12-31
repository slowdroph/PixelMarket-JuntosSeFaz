import { describe, expect, it } from 'vitest';
import {
  PaymentProviderError,
  type PaymentProvider,
} from '../src/modules/payments/providers/payment-provider.js';

describe('PaymentProvider contract', () => {
  it('supports normalized initiation results with provider metadata', async () => {
    const provider: PaymentProvider = {
      name: 'mock',
      initiatePayment(input) {
        return Promise.resolve({
          providerTransactionId: `txn_${input.paymentId}`,
          status: 'processing',
          providerEnvironment: 'mock',
          simulated: true,
          instructions: null,
        });
      },
    };

    const result = await provider.initiatePayment({
      paymentId: 'payment-1',
      orderId: 'order-1',
      amount: 4900,
      currency: 'USD',
    });

    expect(result).toEqual({
      providerTransactionId: 'txn_payment-1',
      status: 'processing',
      providerEnvironment: 'mock',
      simulated: true,
      instructions: null,
    });
  });

  it('represents provider failures with normalized metadata', () => {
    const cause = new Error('Connection reset');
    const error = new PaymentProviderError('Gateway unavailable.', {
      provider: 'juntos-se-faz',
      code: 'PROVIDER_UNAVAILABLE',
      retryable: true,
      cause,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(PaymentProviderError);
    expect(error.name).toBe('PaymentProviderError');
    expect(error.provider).toBe('juntos-se-faz');
    expect(error.code).toBe('PROVIDER_UNAVAILABLE');
    expect(error.retryable).toBe(true);
    expect(error.cause).toBe(cause);
  });

  it('defaults provider errors to non-retryable', () => {
    const error = new PaymentProviderError('Card declined.', {
      provider: 'juntos-se-faz',
      code: 'CARD_DECLINED',
    });

    expect(error.retryable).toBe(false);
    expect(error.cause).toBeUndefined();
  });
});
