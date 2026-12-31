import type {
  InitiatePaymentInput,
  PaymentProvider,
  ProviderPaymentResult,
} from './payment-provider.js';

/**
 * Local development provider. It never contacts a gateway, never approves a
 * payment automatically and is always identifiable as mock in the result.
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
