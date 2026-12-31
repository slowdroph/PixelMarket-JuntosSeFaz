import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import {
  errorHandler,
  notFoundHandler,
} from './common/middleware/error-handler.js';
import { env } from './config/env.js';
import { openApiDocument } from './docs/openapi.js';
import { healthRouter } from './modules/health/health.routes.js';
import { ordersRouter } from './modules/orders/order.routes.js';
import { paymentsRouter } from './modules/payments/payment.routes.js';
import { productsRouter } from './modules/products/product.routes.js';

export const app = express();

app.disable('x-powered-by');
app.use(
  cors({
    origin(origin, callback) {
      // Permite requisições de mesma origem/ferramentas sem cabeçalho Origin
      // e apenas a origem configurada da loja no navegador.
      callback(null, origin === undefined || origin === env.CORS_ORIGIN);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
  }),
);
app.use(express.json());

app.get('/api/openapi.json', (_request, response) => {
  response.status(200).json(openApiDocument);
});

app.use(
  '/api/docs',
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    customSiteTitle: 'Documentação da API do PixelMarket',
  }),
);

app.use('/api/health', healthRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/payments', paymentsRouter);

app.use(notFoundHandler);
app.use(errorHandler);
