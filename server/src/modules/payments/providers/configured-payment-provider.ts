import { env } from '../../../config/env.js';
import { createPaymentProvider } from './payment-provider-factory.js';
import type { PaymentProvider } from './payment-provider.js';

let configuredProvider: PaymentProvider | null = null;

/**
 * Resolve e armazena em cache o provedor configurado no servidor. A seleção
 * acontece a partir de variáveis de ambiente exclusivas do servidor; payloads
 * de requisição nunca podem escolhê-lo.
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
