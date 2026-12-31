import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { initializeModels } from './config/model-initialization.js';

async function startServer(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  await initializeModels();

  const server = app.listen(env.PORT, () => {
    console.log(
      `API do PixelMarket ouvindo em http://localhost:${env.PORT} (${env.NODE_ENV})`,
    );
  });

  let shuttingDown = false;

  const shutdown = (signal: NodeJS.Signals): void => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    console.log(`Sinal ${signal} recebido; encerrando a API do PixelMarket.`);

    server.close(() => {
      void disconnectDatabase()
        .catch((error: unknown) => {
          console.error('Falha ao desconectar do MongoDB:', error);
        })
        .finally(() => {
          process.exit(0);
        });
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startServer().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Erro de inicialização desconhecido';

  console.error(`Falha ao iniciar a API do PixelMarket: ${message}`);
  process.exit(1);
});
