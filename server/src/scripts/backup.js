// Copies the whole database, CV files included, into one encrypted file, and puts it back.
// For databases without their own backups, such as the free Atlas size.
//   npm run backup -- new-key                     prints a key. Set it as BACKUP_KEY, and keep it away from the backups
//   npm run backup -- save FILE
//   npm run backup -- check FILE                  reads it and counts, changes nothing
//   npm run backup -- restore FILE                only into an EMPTY database whose name contains "restore"
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createWriteStream, existsSync, readFileSync, renameSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip, gunzipSync } from 'node:zlib';
import mongoose from 'mongoose';
import { assertConfig, config, databaseProblems } from '../config.js';

const { EJSON } = mongoose.mongo.BSON;
const MARK = Buffer.from('GHJB1');
const SKIP = /^(system\.|ratelimits$|sessions$)/; // after a restore everyone signs in again

function readKey(text = process.env.BACKUP_KEY) {
  const key = Buffer.from(text ?? '', 'base64');
  if (key.length !== 32) throw new Error('Set BACKUP_KEY first. "npm run backup -- new-key" makes one.');
  return key;
}

export async function save(db, file, key) {
  if (existsSync(file)) throw new Error('That file exists already. Choose a new name.');
  const counts = {};
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !SKIP.test(n)).sort();
  // One moment in time, so an application is never saved without its CV.
  const session = db.client.startSession({ snapshot: true });
  const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key, iv);
  async function* lines() {
    for (const name of names) {
      counts[name] = 0;
      for await (const doc of db.collection(name).find({}, { session })) { counts[name]++; yield `${JSON.stringify([name])}${EJSON.stringify(doc, { relaxed: false })}\n`; }
    }
    yield `${JSON.stringify(['end'])}${JSON.stringify(counts)}\n`;
  }
  async function* sealed(source) { yield MARK; yield iv; for await (const part of source) yield cipher.update(part); yield cipher.final(); yield cipher.getAuthTag(); }
  try { await pipeline(Readable.from(lines()), createGzip(), sealed, createWriteStream(`${file}.part`, { mode: 0o600 })); } finally { await session.endSession(); }
  renameSync(`${file}.part`, file); // a half-written file never looks like a backup
  return counts;
}

/** Everything in the file. Throws if it is damaged, changed, incomplete, or the key is wrong. */
export function open(file, key) {
  const raw = readFileSync(file);
  if (!raw.subarray(0, 5).equals(MARK)) throw new Error('This is not a backup file.');
  const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(5, 17));
  decipher.setAuthTag(raw.subarray(-16));
  let text;
  try { text = gunzipSync(Buffer.concat([decipher.update(raw.subarray(17, -16)), decipher.final()])).toString(); } catch { throw new Error('The backup cannot be read: the key is wrong or the file is damaged.'); }
  const all = new Map(); let counts;
  for (const line of text.split('\n')) {
    if (!line) continue;
    const cut = line.indexOf(']') + 1; const [name] = JSON.parse(line.slice(0, cut));
    if (name === 'end') { counts = JSON.parse(line.slice(cut)); continue; }
    if (!all.has(name)) all.set(name, []);
    all.get(name).push(EJSON.parse(line.slice(cut), { relaxed: false }));
  }
  for (const [name, n] of Object.entries(counts ?? { missing: 1 })) if ((all.get(name)?.length ?? 0) !== n) throw new Error('The backup is incomplete.');
  return { all, counts };
}

export async function restore(db, file, key) {
  if (!/restore/i.test(db.databaseName)) throw new Error('Restore only into a new database with "restore" in its name. Look at it, then point the app at it.');
  const { all, counts } = open(file, key);
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) if (await db.collection(name).findOne({})) throw new Error('That database is not empty. Nothing was changed.');
  for (const [name, docs] of all) for (let i = 0; i < docs.length; i += 200) await db.collection(name).insertMany(docs.slice(i, i + 200), { ordered: true });
  return counts;
}

if (import.meta.main) {
  const [what, file] = process.argv.slice(2);
  try {
    if (what === 'new-key') console.log(randomBytes(32).toString('base64'));
    else if (what === 'check' && file) console.log('The backup is complete:', open(file, readKey()).counts);
    else if (['save', 'restore'].includes(what) && file) {
      const key = readKey();
      if (what === 'save') assertConfig(config, databaseProblems); // a restore database has its own naming rule
      const client = await new mongoose.mongo.MongoClient(config.mongoUri).connect();
      try { console.log(what === 'save' ? 'Saved:' : 'Restored:', await (what === 'save' ? save : restore)(client.db(), file, key)); } finally { await client.close(); }
    } else { console.error('usage: npm run backup -- new-key | save FILE | check FILE | restore FILE'); process.exitCode = 1; }
  } catch (err) { console.error(/Mongo/.test(err.name) ? `The database did not answer (${err.name}).` : err.message); process.exitCode = 1; }
}
