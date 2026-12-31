import { Router } from 'express';
import { pingDatabase } from '../../config/database.js';

export const healthRouter = Router();

healthRouter.get('/', (_request, response) => {
  response.status(200).json({
    status: 'ok',
    service: 'pixelmarket-api',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/ready', async (_request, response) => {
  const ready = await pingDatabase();

  response.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'not_ready',
    service: 'pixelmarket-api',
    database: ready ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});
