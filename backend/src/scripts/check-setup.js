// Tries every outside service with the current settings, before real people do. It writes nothing
// that stays and never prints a secret. usage: npm run check-setup [-- you@example.com] (sends a test email)
import nodemailer from 'nodemailer';
import mongoose from 'mongoose';
import { config, configProblems } from '../config.js';
import { scanFile, scannerVersion } from '../lib/cv-check.js';
import { EICAR } from '../lib/eicar.js';
import { mailOptions, sendMail } from '../lib/mail.js';

let failed = 0;
async function check(name, run) {
  try { console.log(`OK      ${name}${await run().then((x) => (x ? `: ${x}` : ''))}`); } catch (err) {
    failed++;
    // Connection errors can repeat the address, which may hold a password.
    console.log(`PROBLEM ${name}: ${String(err.message).replace(/\w+(\+srv)?:\/\/\S+/g, '[address]')}`);
  }
}
console.log(`Environment: ${config.name}`);
await check('settings', async () => { const p = configProblems(config); if (p.length) throw new Error(p.join('; ')); });
if (config.mongoUri) {
  await check('database connection', async () => { await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10_000 }); });
  if (mongoose.connection.readyState === 1) {
    await check('database can write in transactions', () => mongoose.connection.transaction(async (session) => {
      await mongoose.connection.db.collection('ratelimits').insertOne({ _id: `check-setup:${process.pid}`, count: 0, resetAt: new Date() }, { session });
      await mongoose.connection.db.collection('ratelimits').deleteOne({ _id: `check-setup:${process.pid}` }, { session });
    }).then(() => ''));
    await mongoose.disconnect();
  }
}
if (config.smtpUrl) await check('email sign-in', async () => { await nodemailer.createTransport(mailOptions()).verify(); });
const to = process.argv[2];
if (to) await check('test email sent', async () => { await sendMail({ to, subject: 'GamHub Jobs test message', text: 'Email is set up.' }); return 'now check that it arrived, and not in spam'; });
if (config.scanner) {
  await check('virus scanner', scannerVersion);
  await check('virus scanner finds the test virus', async () => { if (await scanFile(EICAR) !== 'infected') throw new Error('it did not. Are the virus definitions loaded?'); });
} else console.log('NOTE    virus scanner: not set up, so CVs are not scanned');
process.exit(failed ? 1 : 0);
