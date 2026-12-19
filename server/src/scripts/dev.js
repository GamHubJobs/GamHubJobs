// Development server. Without MONGODB_URI it uses a temporary database filled with the
// website's listings and three test accounts. Everything is lost when it stops.
import { config } from '../config.js';
import { start } from '../server.js';

if (config.hosted) throw new Error('This script is for development only');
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
  // Fixed codes, only for this temporary database: admin@ is ready to use, new-admin@ still has to set up two-step verification.
  const { hashRecovery, newSecret, seal } = await import('../lib/two-factor.js');
  const { hashToken } = await import('../lib/crypto.js');
  const { EmailToken } = await import('../models/index.js');
  const secret = newSecret(); const recovery = Array.from({ length: 40 }, (_, i) => `test-code-${i + 10}`);
  await User.updateOne({ email: 'admin@example.test' }, { twoFactor: { secret: seal(secret), lastStep: 0, enabledAt: new Date(), recovery: recovery.map(hashRecovery) } });
  const fresh = await User.create({ email: 'new-admin@example.test', name: 'New admin', role: 'admin', passwordHash, emailVerifiedAt: new Date() });
  await EmailToken.create({ user: fresh._id, kind: 'two-factor', tokenHash: hashToken('test-setup-code-123456'), expiresAt: new Date(Date.now() + 864e5) });
  console.log(`Temporary database ready. Accounts: candidate@, employer@ and admin@example.test, password "test-password"
admin@ also needs a code: use test-code-10 to test-code-49, each works once, or add this key to an authenticator app: ${secret}`);
}
