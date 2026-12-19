// Makes an existing, confirmed account an administrator, or takes that away. There is no way to
// do this through the website or API.
// usage: npm run make-admin -- person@example.com              (also prints a setup code)
//        npm run make-admin -- person@example.com --reset-code (lost phone and recovery codes)
//        npm run make-admin -- person@example.com --remove
import { assertConfig, config, databaseProblems } from '../config.js';
import { connect, disconnect } from '../db.js';
import { hashToken, newToken } from '../lib/crypto.js';
import { audit } from '../lib/helpers.js';
import { EmailToken, Session, User } from '../models/index.js';

const email = process.argv[2]?.trim().toLowerCase();
const option = process.argv[3];
if (!email || (option && !['--remove', '--reset-code'].includes(option))) {
  console.error('usage: npm run make-admin -- person@example.com [--reset-code | --remove]');
  process.exit(1);
}
assertConfig(config, databaseProblems);
await connect(config.mongoUri);
const find = option ? { email, role: 'admin' } : { email, emailVerifiedAt: { $ne: null } };
// Two-step verification always starts again, so nothing set up before is trusted.
const user = await User.findOneAndUpdate(find, { $set: { role: option === '--remove' ? 'employer' : 'admin' }, $unset: { twoFactor: 1 } });
if (user) {
  await Session.deleteMany({ user: user._id });
  await EmailToken.deleteMany({ user: user._id, kind: 'two-factor' });
  await audit(null, { '--remove': 'user.remove-admin', '--reset-code': 'user.reset-two-factor' }[option] ?? 'user.make-admin', user);
}
if (!user) console.log(option ? 'No administrator uses that email.' : 'No confirmed account uses that email.');
else if (option === '--remove') console.log(`${email} is now an employer account and is signed out.`);
else {
  const code = newToken();
  await EmailToken.create({ user: user._id, kind: 'two-factor', tokenHash: hashToken(code), expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) });
  console.log(`${email} is an administrator and must sign in again.\nSetup code for two-step verification, valid for 24 hours:\n\n  ${code}\n\nGive it to them in person or by phone, not by email.`);
}
if (!await User.exists({ role: 'admin', disabledAt: null })) console.log('Warning: there is no administrator now.');
await disconnect();
process.exit(user ? 0 : 1);
