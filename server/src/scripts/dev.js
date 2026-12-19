// Development server. Without MONGODB_URI it uses a temporary database filled with the
// website's listings and three test accounts. Everything is lost when it stops.
import { config } from '../config.js';
import { start } from '../server.js';

if (config.production) throw new Error('This script is for development only');
if (config.mongoUri) await start();
else {
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await start(mongo.getUri('gamhub'));
  const { seed } = await import('./seed.js');
  const { User } = await import('../models/index.js');
  const { hashPassword } = await import('../lib/crypto.js');
  await seed();
  const passwordHash = await hashPassword('test-password');
  for (const role of ['candidate', 'employer', 'admin']) {
    await User.create({ email: `${role}@example.test`, name: `Test ${role}`, role, passwordHash, emailVerifiedAt: new Date() });
  }
  console.log('Temporary database ready. Accounts: candidate@, employer@ and admin@example.test, password "test-password"');
}
