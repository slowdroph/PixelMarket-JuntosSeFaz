import type {
  InitiatePaymentInput,
  PaymentProvider,
  ProviderPaymentResult,
} from './payment-provider.js';

/**
 * Provedor local de desenvolvimento. Nunca contata um gateway, nunca aprova
 * um pagamento automaticamente e é sempre identificável como mock no resultado.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock' as const;

  initiatePayment(input: InitiatePaymentInput): Promise<ProviderPaymentResult> {
    return Promise.resolve({
      providerTransactionId: `mock_${input.paymentId}`,
      status: 'pending',
      providerEnvironment: 'mock',
      simulated: true,
      instructions: {
        method: 'pix',
        code: `MOCK_PIX_NOT_PAYABLE_${input.paymentId}`,
        payable: false,
      },
    });
  }
}
