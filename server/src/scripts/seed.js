// Copies the website's jobs and companies into MongoDB, keeping their ids so that
// /job/<id> and /company/<id> links still work. Safe to repeat: it never overwrites.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { assertConfig, config, databaseProblems } from '../config.js';
import { connect, disconnect } from '../db.js';
import { Company, Job } from '../models/index.js';

const read = (name) => readFileSync(new URL(`../../../${name}`, import.meta.url), 'utf8');
const readSite = () => vm.runInContext(
  `${read('companies-data.js')}\n;${read('job-listings-data.js')}\n;({ companies: companyListings, jobs: JOB_LISTINGS, parse: ghjParseDeadline })`,
  vm.createContext({}));
/** The site's parser returns local midnight; the server stores UTC days. */
const utcDay = (d) => d && new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
const http = (u) => (/^https?:\/\//.test(u || '') ? u : '');

export async function seed() {
  const site = readSite();
  let added = 0;
  const insert = async (Model, slug, data) => {
    const doc = { slug, owner: null, status: 'approved', expiresAt: null, ...data };
    const result = await Model.updateOne({ slug }, { $setOnInsert: doc }, { upsert: true });
    added += result.upsertedCount;
  };
  for (const c of site.companies) {
    await insert(Company, c.id, {
      name: c.name, description: c.description, industry: c.industry, location: c.location, website: http(c.website), email: c.email,
      phone: c.phone, logoUrl: http(c.logo), size: c.size, founded: c.founded, featured: !!c.featured, approvedAt: new Date(),
    });
  }
  const ids = new Map((await Company.find({ owner: null }, 'slug')).map((c) => [c.slug, c._id]));
  for (const j of site.jobs) {
    await insert(Job, j.id, {
      company: ids.get(j.companyId) ?? null, companyName: j.company, title: j.title, location: j.location, category: j.category, type: j.type,
      salary: j.salary, experience: j.experience, description: j.description, requirements: j.requirements, perks: j.perks, logoUrl: http(j.logo),
      contactEmail: j.email, applyInfo: j.applyInfo, applyUrl: http(j.applyLink), deadline: utcDay(site.parse(j.deadline)),
      approvedAt: new Date(j.postedDate || Date.now()),
    });
  }
  return { added, companies: site.companies.length, jobs: site.jobs.length };
}

if (import.meta.main) {
  assertConfig(config, databaseProblems);
  await connect(config.mongoUri);
  console.log(await seed());
  await disconnect();
}
