// Makes an existing, confirmed account an administrator. There is no way to do this
// through the website or API. usage: npm run make-admin -- person@example.com
import { config } from '../config.js';
import { connect, disconnect } from '../db.js';
import { audit } from '../lib/helpers.js';
import { Session, User } from '../models/index.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('usage: npm run make-admin -- person@example.com');
  process.exit(1);
}
await connect(config.mongoUri);
const user = await User.findOneAndUpdate({ email, emailVerifiedAt: { $ne: null } }, { role: 'admin' });
if (user) {
  await Session.deleteMany({ user: user._id });
  await audit(null, 'user.make-admin', user);
}
console.log(user ? `${email} is now an administrator. They need to sign in again.` : 'No confirmed account uses that email.');
await disconnect();
process.exit(user ? 0 : 1);
