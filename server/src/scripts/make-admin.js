// Makes an existing, confirmed account an administrator, or takes that away. There is no way to
// do this through the website or API.
// usage: npm run make-admin -- person@example.com
//        npm run make-admin -- person@example.com --remove
import { assertConfig, config, databaseProblems } from '../config.js';
import { connect, disconnect } from '../db.js';
import { audit } from '../lib/helpers.js';
import { Session, User } from '../models/index.js';

const email = process.argv[2]?.trim().toLowerCase();
const remove = process.argv[3] === '--remove';
if (!email || (process.argv[3] && !remove)) {
  console.error('usage: npm run make-admin -- person@example.com [--remove]');
  process.exit(1);
}
assertConfig(config, databaseProblems);
await connect(config.mongoUri);
const user = await User.findOneAndUpdate({ email, ...(remove ? { role: 'admin' } : { emailVerifiedAt: { $ne: null } }) }, { role: remove ? 'employer' : 'admin' });
if (user) {
  await Session.deleteMany({ user: user._id });
  await audit(null, remove ? 'user.remove-admin' : 'user.make-admin', user);
}
if (!user) console.log(remove ? 'No administrator uses that email.' : 'No confirmed account uses that email.');
else console.log(remove ? `${email} is now an employer account and is signed out.` : `${email} is now an administrator. They need to sign in again.`);
if (!await User.exists({ role: 'admin', disabledAt: null })) console.log('Warning: there is no administrator now.');
await disconnect();
process.exit(user ? 0 : 1);
