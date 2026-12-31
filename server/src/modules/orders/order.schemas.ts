import { z } from 'zod';
import { objectIdSchema } from '../../common/validation.js';

export const createOrderSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(2, 'Customer name must be at least 2 characters long.')
      .max(120, 'Customer name must be at most 120 characters long.'),
    customerEmail: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, 'Customer email must be at most 254 characters long.')
      .pipe(z.email({ error: 'Invalid email address.' })),
    productId: objectIdSchema,
    quantity: z
      .number({ error: 'Quantity must be a number.' })
      .int({ error: 'Quantity must be an integer.' })
      .min(1, 'Quantity must be at least 1.')
      .max(1000, 'Quantity must be at most 1000.'),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
