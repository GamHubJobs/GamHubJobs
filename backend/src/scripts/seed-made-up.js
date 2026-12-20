// Fills a staging or development database with made-up people and listings. Prints one random
// password for all of them, once. Refuses to run in production. usage: npm run seed-made-up
import { randomBytes } from 'node:crypto';
import { assertConfig, config, databaseProblems } from '../config.js';
import { connect, disconnect } from '../db.js';
import { hashPassword } from '../lib/crypto.js';
import { addDays, startOfToday } from '../lib/plans.js';
import { Company, Job, TalentProfile, User } from '../models/index.js';

const JOBS = [['Accounts Assistant', 'Finance', 'Banjul'], ['Primary School Teacher', 'Education', 'Brikama'], ['Hotel Receptionist', 'Hospitality', 'Kololi']];
const PEOPLE = [['Made-up Person One', 'Accountant', 'Finance'], ['Made-up Person Two', 'Graphic Designer', 'Design']];

export async function seedMadeUp(password = randomBytes(12).toString('base64url')) {
  if (config.name === 'production') throw new Error('Made-up data does not belong in production');
  const passwordHash = await hashPassword(password); const emailVerifiedAt = new Date(); const approvedAt = new Date();
  const person = (email, name, role) => User.findOneAndUpdate({ email }, { $set: { passwordHash }, $setOnInsert: { name, role, emailVerifiedAt } }, { upsert: true, returnDocument: 'after' });
  const listing = (Model, slug, data) => Model.updateOne({ slug }, { $setOnInsert: { slug, status: 'approved', approvedAt, ...data } }, { upsert: true });
  const employer = await person('employer@example.test', 'Made-up Employer', 'employer');
  await listing(Company, 'made-up-company', { owner: employer._id, name: 'Made-up Company', description: 'This company does not exist. It is here for testing.', industry: 'Testing', location: 'Banjul', email: 'company@example.test' });
  const company = await Company.findOne({ slug: 'made-up-company' });
  for (const [i, [title, category, location]] of JOBS.entries()) {
    await listing(Job, `made-up-job-${i + 1}`, { owner: employer._id, company: company._id, companyName: company.name, title, category, location, type: 'Full-Time', contactEmail: 'jobs@example.test',
      description: `This job does not exist. It is here for testing. Responsibilities include: helping the ${category.toLowerCase()} team; keeping clear records; answering questions politely.`,
      requirements: '• At least 1 year of experience\n• Good communication skills\n• Good knowledge of Microsoft Excel', deadline: addDays(startOfToday(), 60) });
  }
  for (const [i, [name, title, category]] of PEOPLE.entries()) {
    const user = await person(`candidate${i + 1}@example.test`, name, 'candidate');
    await listing(TalentProfile, `made-up-profile-${i + 1}`, { owner: user._id, name, title, category, summary: 'This person does not exist. The profile is here for testing.', skills: ['Testing', 'Teamwork'],
      contactEmail: `candidate${i + 1}@example.test`, consentAt: new Date() });
  }
  return { password, accounts: ['employer@example.test', ...PEOPLE.map((_, i) => `candidate${i + 1}@example.test`)] };
}
if (import.meta.main) {
  assertConfig(config, databaseProblems);
  await connect(config.mongoUri);
  const { password, accounts } = await seedMadeUp();
  console.log(`Accounts: ${accounts.join(', ')}\nPassword for all of them: ${password}\nThese addresses cannot receive email. To test email, sign up with your own.`);
  await disconnect();
}
