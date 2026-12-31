import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';
import { CONFIGURED_PAYMENT_PROVIDERS } from '../modules/payments/payment.types.js';

dotenv.config({
  path: path.resolve(import.meta.dirname, '../../.env'),
  quiet: true,
});

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z
      .string()
      .regex(
        /^mongodb(\+srv)?:\/\/\S+$/,
        'Must be a MongoDB connection string starting with mongodb:// or mongodb+srv://',
      ),
    CORS_ORIGIN: z
      .string()
      .trim()
      .default('http://localhost:5173')
      .pipe(z.url({ error: 'Must be a valid URL.' }))
      .transform((value) => value.replace(/\/+$/, '')),
    PAYMENT_PROVIDER: z.enum(CONFIGURED_PAYMENT_PROVIDERS).default('mock'),
    JUNTOS_SEFAZ_API_TOKEN: z
      .string()
      .transform((value) => value.trim())
      .transform((value) => (value.length === 0 ? undefined : value))
      .optional(),
    JUNTOS_SEFAZ_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1)
      .max(60_000)
      .default(10_000),
  })
  .superRefine((data, context) => {
    if (
      data.PAYMENT_PROVIDER === 'juntos-se-faz' &&
      data.JUNTOS_SEFAZ_API_TOKEN === undefined
    ) {
      context.addIssue({
        code: 'custom',
        path: ['JUNTOS_SEFAZ_API_TOKEN'],
        message:
          'JUNTOS_SEFAZ_API_TOKEN is required when PAYMENT_PROVIDER is "juntos-se-faz".',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(input: NodeJS.ProcessEnv): Env {
  const parsedEnv = envSchema.safeParse(input);

  if (!parsedEnv.success) {
    const details = parsedEnv.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');

    throw new Error(`Invalid environment variables: ${details}`);
  }

  return parsedEnv.data;
}

export const env = parseEnv(process.env);
