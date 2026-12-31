import { z } from 'zod';
import { AppError } from './errors.js';

export const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
export const CURRENCY_PATTERN = /^[A-Z]{3}$/;

export const objectIdSchema = z
  .string()
  .regex(OBJECT_ID_PATTERN, 'Identificador inválido.');

export const idParamsSchema = z.object({
  id: objectIdSchema,
});

export function parseWithSchema<T>(
  schema: z.ZodType<T>,
  input: unknown,
  source: 'body' | 'params' | 'query' = 'body',
): T {
  const result = schema.safeParse(input);

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: [source, ...issue.path.map((segment) => String(segment))].join('.'),
      message: issue.message,
    }));

    throw new AppError(400, 'VALIDATION_ERROR', 'Falha na validação da requisição.', {
      details,
    });
  }

  return result.data;
}
