import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/);
const timestampSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid timestamp.');

export const errorResponseSchema = z
  .object({
    error: z
      .object({
        code: z.string(),
        message: z.string(),
        details: z
          .array(
            z
              .object({
                path: z.string(),
                message: z.string(),
              })
              .strict(),
          )
          .optional(),
      })
      .strict(),
  })
  .strict();

export const healthResponseSchema = z
  .object({
    status: z.literal('ok'),
    service: z.literal('pixelmarket-api'),
    timestamp: timestampSchema,
  })
  .strict();

export const readinessResponseSchema = z
  .object({
    status: z.enum(['ready', 'not_ready']),
    service: z.literal('pixelmarket-api'),
    database: z.enum(['connected', 'disconnected']),
    timestamp: timestampSchema,
  })
  .strict();

export const productSchema = z
  .object({
    id: objectIdSchema,
    name: z.string(),
    slug: z.string(),
    description: z.string(),
    price: z.number().int().nonnegative(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    imageUrl: z.string(),
    category: z.string(),
    isActive: z.boolean(),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .strict();

export const productResponseSchema = z
  .object({ data: productSchema })
  .strict();

export const productListResponseSchema = z
  .object({ data: z.array(productSchema) })
  .strict();

export const orderSchema = z
  .object({
    id: objectIdSchema,
    customerName: z.string(),
    customerEmail: z.string(),
    productId: objectIdSchema,
    quantity: z.number().int().positive(),
    unitPrice: z.number().int().nonnegative(),
    totalAmount: z.number().int().nonnegative(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    status: z.literal('pending'),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .strict();

export const orderResponseSchema = z.object({ data: orderSchema }).strict();

export const publicOrderSchema = orderSchema.omit({
  customerName: true,
  customerEmail: true,
});

export const publicOrderResponseSchema = z
  .object({ data: publicOrderSchema })
  .strict();

export const paymentStatusSchema = z.enum([
  'pending',
  'processing',
  'approved',
  'rejected',
  'cancelled',
  'failed',
]);

export const paymentInstructionsSchema = z
  .object({
    method: z.literal('pix'),
    code: z.string().min(1),
    payable: z.boolean(),
  })
  .strict();

export const paymentSchema = z
  .object({
    id: objectIdSchema,
    orderId: objectIdSchema,
    provider: z.enum(['manual', 'mock', 'juntos-se-faz']),
    providerTransactionId: z.string().nullable(),
    providerEnvironment: z.enum(['staging', 'mock']).nullable(),
    simulated: z.boolean(),
    instructions: paymentInstructionsSchema.nullable(),
    amount: z.number().int().nonnegative(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    status: paymentStatusSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .strict();

export const paymentResponseSchema = z
  .object({ data: paymentSchema })
  .strict();

export const paymentListResponseSchema = z
  .object({ data: z.array(paymentSchema) })
  .strict();

export const openApiDocumentSchema = z.object({
  openapi: z.literal('3.0.3'),
  paths: z.record(z.string(), z.unknown()),
});

export function parseBody<T>(
  schema: z.ZodType<T>,
  response: { body: unknown },
): T {
  return schema.parse(response.body);
}
