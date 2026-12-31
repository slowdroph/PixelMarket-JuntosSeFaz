import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { initializeModels } from '../config/model-initialization.js';
import { seedProducts } from '../modules/products/product.seed.js';

async function main(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  await initializeModels();

  const result = await seedProducts();

  console.log(
    `Seed de produtos concluído: ${result.inserted} inseridos, ${result.skipped} já existentes (${result.total} no total).`,
  );
}

try {
  await main();
} catch (error: unknown) {
  const message =
    error instanceof Error ? error.message : 'Falha desconhecida no seed';

  console.error(`Falha no seed de produtos: ${message}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
