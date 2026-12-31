import mongoose from 'mongoose';

const CONNECT_OPTIONS = {
  serverSelectionTimeoutMS: 5000,
} as const;

// Falha rapidamente em vez de enfileirar consultas enquanto o banco está indisponível.
mongoose.set('bufferCommands', false);

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}

export async function connectDatabase(uri: string): Promise<void> {
  if (isDatabaseConnected()) {
    return;
  }

  await mongoose.connect(uri, CONNECT_OPTIONS);
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.disconnected) {
    return;
  }

  await mongoose.disconnect();
}

export async function pingDatabase(): Promise<boolean> {
  if (!isDatabaseConnected()) {
    return false;
  }

  const database = mongoose.connection.db;

  if (database === undefined) {
    return false;
  }

  try {
    const result: unknown = await database.admin().ping();

    return (
      typeof result === 'object' &&
      result !== null &&
      'ok' in result &&
      result.ok === 1
    );
  } catch {
    return false;
  }
}
