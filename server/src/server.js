import { createApp } from './app.js';
import { assertConfig, config } from './config.js';
import { connect, disconnect } from './db.js';

export async function start(uri = config.mongoUri) {
  assertConfig();
  if (!uri) throw new Error('Set MONGODB_URI, or use "npm run dev" for a temporary database');
  await connect(uri);
  const server = createApp().listen(config.port, ...(config.hosted ? [] : ['localhost']), () => console.log(`API ready on port ${config.port} (${config.name})`));
  const stop = () => server.close(async () => { await disconnect(); process.exit(0); });
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  return server;
}
if (import.meta.main) await start();
