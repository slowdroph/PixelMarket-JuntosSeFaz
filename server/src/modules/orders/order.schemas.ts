import { z } from 'zod';
import { objectIdSchema } from '../../common/validation.js';

export const createOrderSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(2, 'O nome do cliente deve ter pelo menos 2 caracteres.')
      .max(120, 'O nome do cliente deve ter no máximo 120 caracteres.'),
    customerEmail: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, 'O e-mail do cliente deve ter no máximo 254 caracteres.')
      .pipe(z.email({ error: 'Endereço de e-mail inválido.' })),
    productId: objectIdSchema,
    quantity: z
      .number({ error: 'A quantidade deve ser um número.' })
      .int({ error: 'A quantidade deve ser um número inteiro.' })
      .min(1, 'A quantidade deve ser pelo menos 1.')
      .max(1000, 'A quantidade deve ser no máximo 1000.'),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
