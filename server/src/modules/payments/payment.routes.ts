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

// O status do pagamento nunca é aceito em requisições públicas; a criação sempre
// começa em "pending" e as transições acontecem apenas em serviços confiáveis.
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
