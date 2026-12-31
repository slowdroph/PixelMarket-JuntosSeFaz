import { Router } from 'express';
import { idParamsSchema, parseWithSchema } from '../../common/validation.js';
import { createOrderSchema } from './order.schemas.js';
import { createOrder, getOrderById } from './order.service.js';

export const ordersRouter = Router();

ordersRouter.post('/', async (request, response) => {
  const input = parseWithSchema(createOrderSchema, request.body, 'body');
  const order = await createOrder(input);

  response.status(201).json({ data: order });
});

ordersRouter.get('/:id', async (request, response) => {
  const { id } = parseWithSchema(idParamsSchema, request.params, 'params');
  const order = await getOrderById(id);

  response.status(200).json({ data: order });
});
