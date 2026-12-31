import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({
  path: path.resolve(import.meta.dirname, '../../.env'),
  quiet: true,
});

const envSchema = z.object({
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
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');

  throw new Error(`Invalid environment variables: ${details}`);
}

export const env = parsedEnv.data;
