import { describe, expect, it } from 'vitest';
import { createPaymentProvider } from '../src/modules/payments/providers/payment-provider-factory.js';
import { MockPaymentProvider } from '../src/modules/payments/providers/mock-payment-provider.js';

describe('MockPaymentProvider', () => {
  it('completes locally, stays pending and is explicitly identifiable as mock', async () => {
    const provider = new MockPaymentProvider();

    const result = await provider.initiatePayment({
      paymentId: '64b7f0c2a1b2c3d4e5f6071a',
      orderId: '64b7f0c2a1b2c3d4e5f60719',
      amount: 3990,
      currency: 'BRL',
    });

    expect(result).toEqual({
      providerTransactionId: 'mock_64b7f0c2a1b2c3d4e5f6071a',
      status: 'pending',
      providerEnvironment: 'mock',
      simulated: true,
      instructions: {
        method: 'pix',
        code: 'MOCK_PIX_NOT_PAYABLE_64b7f0c2a1b2c3d4e5f6071a',
        payable: false,
      },
    });
  });

  it('never auto-approves across repeated initiations', async () => {
    const provider = new MockPaymentProvider();

    for (let index = 0; index < 3; index += 1) {
      const result = await provider.initiatePayment({
        paymentId: `payment-${index}`,
        orderId: 'order-1',
        amount: 1000,
        currency: 'USD',
      });

      expect(result.status).toBe('pending');
      expect(result.simulated).toBe(true);
      expect(result.providerEnvironment).toBe('mock');
      expect(result.instructions?.payable).toBe(false);
    }
  });

  it('is selected by the provider factory for PAYMENT_PROVIDER=mock', () => {
    const provider = createPaymentProvider({
      provider: 'mock',
      juntosSeFazTimeoutMs: 10_000,
    });

    expect(provider).toBeInstanceOf(MockPaymentProvider);
    expect(provider.name).toBe('mock');
  });

  it('requires a token when the factory builds the juntos-se-faz provider', () => {
    expect(() =>
      createPaymentProvider({
        provider: 'juntos-se-faz',
        juntosSeFazTimeoutMs: 10_000,
      }),
    ).toThrow(/JUNTOS_SEFAZ_API_TOKEN é obrigatório/);

    expect(() =>
      createPaymentProvider({
        provider: 'juntos-se-faz',
        juntosSeFazApiToken: '   ',
        juntosSeFazTimeoutMs: 10_000,
      }),
    ).toThrow(/JUNTOS_SEFAZ_API_TOKEN é obrigatório/);
  });
});
