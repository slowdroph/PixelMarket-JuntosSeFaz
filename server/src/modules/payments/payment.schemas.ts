import { z } from 'zod';
import { objectIdSchema } from '../../common/validation.js';

export const createPaymentSchema = z
  .object({
    orderId: objectIdSchema,
  })
  .strict();

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export const listPaymentsQuerySchema = z
  .object({
    orderId: objectIdSchema,
  })
  .strict();

export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
