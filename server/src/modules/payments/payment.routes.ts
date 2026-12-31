import { Router } from 'express';
import { idParamsSchema, parseWithSchema } from '../../common/validation.js';
import { createPaymentSchema } from './payment.schemas.js';
import { createPayment, getPaymentById } from './payment.service.js';

export const paymentsRouter = Router();

// Payment status is never accepted from public requests; creation always
// starts in "pending" and transitions happen only in trusted services.
paymentsRouter.post('/', async (request, response) => {
  const input = parseWithSchema(createPaymentSchema, request.body, 'body');
  const payment = await createPayment(input);

  response.status(201).json({ data: payment });
});

paymentsRouter.get('/:id', async (request, response) => {
  const { id } = parseWithSchema(idParamsSchema, request.params, 'params');
  const payment = await getPaymentById(id);

  response.status(200).json({ data: payment });
});
