import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

const BASE_ENV = {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/pixelmarket',
};

describe('environment validation', () => {
  it('defaults to the mock provider with a safe timeout', () => {
    const env = parseEnv(BASE_ENV);

    expect(env.PAYMENT_PROVIDER).toBe('mock');
    expect(env.JUNTOS_SEFAZ_API_TOKEN).toBeUndefined();
    expect(env.JUNTOS_SEFAZ_TIMEOUT_MS).toBe(10_000);
  });

  it('accepts the juntos-se-faz provider only with a non-empty server token', () => {
    const env = parseEnv({
      ...BASE_ENV,
      PAYMENT_PROVIDER: 'juntos-se-faz',
      JUNTOS_SEFAZ_API_TOKEN: '  server-only-test-token  ',
      JUNTOS_SEFAZ_TIMEOUT_MS: '5000',
    });

    expect(env.PAYMENT_PROVIDER).toBe('juntos-se-faz');
    expect(env.JUNTOS_SEFAZ_API_TOKEN).toBe('server-only-test-token');
    expect(env.JUNTOS_SEFAZ_TIMEOUT_MS).toBe(5000);
  });

  it('fails clearly when juntos-se-faz is selected without a token', () => {
    expect(() =>
      parseEnv({
        ...BASE_ENV,
        PAYMENT_PROVIDER: 'juntos-se-faz',
      }),
    ).toThrow(/JUNTOS_SEFAZ_API_TOKEN é obrigatório/);

    expect(() =>
      parseEnv({
        ...BASE_ENV,
        PAYMENT_PROVIDER: 'juntos-se-faz',
        JUNTOS_SEFAZ_API_TOKEN: '   ',
      }),
    ).toThrow(/JUNTOS_SEFAZ_API_TOKEN é obrigatório/);
  });

  it('rejects unsupported providers and invalid timeouts', () => {
    expect(() =>
      parseEnv({ ...BASE_ENV, PAYMENT_PROVIDER: 'stripe' }),
    ).toThrow(/PAYMENT_PROVIDER/);

    expect(() =>
      parseEnv({ ...BASE_ENV, JUNTOS_SEFAZ_TIMEOUT_MS: '0' }),
    ).toThrow(/JUNTOS_SEFAZ_TIMEOUT_MS/);

    expect(() =>
      parseEnv({ ...BASE_ENV, JUNTOS_SEFAZ_TIMEOUT_MS: '3.5' }),
    ).toThrow(/JUNTOS_SEFAZ_TIMEOUT_MS/);
  });
});
