import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { initializeModels } from '../config/model-initialization.js';
import { seedProducts } from '../modules/products/product.seed.js';

async function main(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  await initializeModels();

  const result = await seedProducts();

  console.log(
    `Product seed complete: ${result.inserted} inserted, ${result.skipped} already present (${result.total} total).`,
  );
}

try {
  await main();
} catch (error: unknown) {
  const message =
    error instanceof Error ? error.message : 'Unknown seed failure';

  console.error(`Product seed failed: ${message}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
