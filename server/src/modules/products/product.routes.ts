import { Router } from 'express';
import { idParamsSchema, parseWithSchema } from '../../common/validation.js';
import {
  getActiveProductById,
  listActiveProducts,
} from './product.service.js';

export const productsRouter = Router();

productsRouter.get('/', async (_request, response) => {
  const products = await listActiveProducts();

  response.status(200).json({ data: products });
});

productsRouter.get('/:id', async (request, response) => {
  const { id } = parseWithSchema(idParamsSchema, request.params, 'params');
  const product = await getActiveProductById(id);

  response.status(200).json({ data: product });
});
