import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      MONGODB_URI:
        process.env.MONGODB_TEST_URI ??
        'mongodb://127.0.0.1:27017/pixelmarket_test',
      // Tests never contact a real gateway. Provider-specific tests inject a
      // mocked fetch or a fake PaymentProvider implementation.
      PAYMENT_PROVIDER: 'mock',
    },
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
