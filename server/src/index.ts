import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { initializeModels } from './config/model-initialization.js';

async function startServer(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  await initializeModels();

  const server = app.listen(env.PORT, () => {
    console.log(
      `PixelMarket API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
    );
  });

  let shuttingDown = false;

  const shutdown = (signal: NodeJS.Signals): void => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    console.log(`Received ${signal}; shutting down PixelMarket API.`);

    server.close(() => {
      void disconnectDatabase()
        .catch((error: unknown) => {
          console.error('Failed to disconnect from MongoDB:', error);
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
    error instanceof Error ? error.message : 'Unknown startup error';

  console.error(`Failed to start PixelMarket API: ${message}`);
  process.exit(1);
});
