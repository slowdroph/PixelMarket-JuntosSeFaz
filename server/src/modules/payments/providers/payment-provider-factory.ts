import type { ConfiguredPaymentProviderName } from '../payment.types.js';
import { JuntosSeFazPaymentProvider } from './juntos-se-faz-payment-provider.js';
import { MockPaymentProvider } from './mock-payment-provider.js';
import type { PaymentProvider } from './payment-provider.js';

export interface PaymentProviderFactoryOptions {
  readonly provider: ConfiguredPaymentProviderName;
  readonly juntosSeFazApiToken?: string | undefined;
  readonly juntosSeFazTimeoutMs: number;
  readonly fetchImpl?: typeof fetch;
}

export function createPaymentProvider(
  options: PaymentProviderFactoryOptions,
): PaymentProvider {
  if (options.provider === 'mock') {
    return new MockPaymentProvider();
  }

  const token = options.juntosSeFazApiToken?.trim();

  if (token === undefined || token.length === 0) {
    throw new Error(
      'JUNTOS_SEFAZ_API_TOKEN é obrigatório quando PAYMENT_PROVIDER é "juntos-se-faz".',
    );
  }

  return new JuntosSeFazPaymentProvider({
    apiToken: token,
    timeoutMs: options.juntosSeFazTimeoutMs,
    ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
  });
}
