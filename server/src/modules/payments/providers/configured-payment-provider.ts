import { env } from '../../../config/env.js';
import { createPaymentProvider } from './payment-provider-factory.js';
import type { PaymentProvider } from './payment-provider.js';

let configuredProvider: PaymentProvider | null = null;

/**
 * Resolves and caches the server-configured provider. Selection happens from
 * server-only environment variables; request payloads can never choose it.
 */
export function getConfiguredPaymentProvider(): PaymentProvider {
  if (configuredProvider === null) {
    configuredProvider = createPaymentProvider({
      provider: env.PAYMENT_PROVIDER,
      juntosSeFazApiToken: env.JUNTOS_SEFAZ_API_TOKEN,
      juntosSeFazTimeoutMs: env.JUNTOS_SEFAZ_TIMEOUT_MS,
    });
  }

  return configuredProvider;
}
