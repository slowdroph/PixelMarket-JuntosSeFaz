import { z } from 'zod';
import { objectIdSchema } from '../../common/validation.js';
import { PAYMENT_PROVIDERS } from './payment.types.js';

export const createPaymentSchema = z
  .object({
    orderId: objectIdSchema,
    provider: z.enum(PAYMENT_PROVIDERS).default('manual'),
  })
  .strict();

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
