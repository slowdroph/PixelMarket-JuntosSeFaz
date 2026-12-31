import { Router } from 'express';
import { idParamsSchema, parseWithSchema } from '../../common/validation.js';
import {
  createPaymentSchema,
  listPaymentsQuerySchema,
} from './payment.schemas.js';
import {
  createPayment,
  getPaymentById,
  listPaymentsByOrderId,
} from './payment.service.js';

export const paymentsRouter = Router();

// Payment status is never accepted from public requests; creation always
// starts in "pending" and transitions happen only in trusted services.
paymentsRouter.post('/', async (request, response) => {
  const input = parseWithSchema(createPaymentSchema, request.body, 'body');
  const payment = await createPayment(input);

  response.status(201).json({ data: payment });
});

paymentsRouter.get('/', async (request, response) => {
  const { orderId } = parseWithSchema(
    listPaymentsQuerySchema,
    request.query,
    'query',
  );
  const payments = await listPaymentsByOrderId(orderId);

  response.status(200).json({ data: payments });
});

paymentsRouter.get('/:id', async (request, response) => {
  const { id } = parseWithSchema(idParamsSchema, request.params, 'params');
  const payment = await getPaymentById(id);

  response.status(200).json({ data: payment });
});
