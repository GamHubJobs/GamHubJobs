import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { User } from '../models/index.js';
import { checkCv, scanFile } from './cv-check.js';
import { badRequest, conflict, notFound, unauthorized } from './errors.js';

/** CVs live in a private store. They are only ever sent through a permission-checked route. */
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'cvs' });
const MAX_CVS = 5;
const tooMany = () => conflict(`You can keep up to ${MAX_CVS} CVs. Delete one first.`, 'CV_LIMIT');
export const checkRoom = async (owner) => { if ((await listCvs(owner)).length >= MAX_CVS) throw tooMany(); };

export async function saveCv(owner, file) {
  // Browsers send names as UTF-8, which the upload parser reads as Latin-1.
  const original = Buffer.from(file.originalname, 'latin1').toString('utf8');
  const { type, ext } = checkCv(file.buffer, original);
  const scan = await scanFile(file.buffer);
  if (scan === 'infected') throw badRequest('Our virus scanner blocked this file.', 'INFECTED_FILE');
  const base = original.replace(/\.[^.]*$/, '').replace(/[^\w .-]+/g, '_').trim().slice(0, 80) || 'cv';
  // Stored under a random name. The person's own name for it is only a label.
  const stream = bucket().openUploadStream(`${randomUUID()}.${ext}`, { metadata: { owner, type, name: `${base}.${ext}`, scan, ...(scan === 'clean' && { scannedAt: new Date() }) } });
  await new Promise((resolve, reject) => {
    stream.once('finish', resolve);
    stream.once('error', reject);
    stream.end(file.buffer);
  });
  // Checked again now it is stored: several uploads may have started together, or the account may be gone.
  const gone = !await User.exists({ _id: owner });
  if (gone || (await listCvs(owner)).length > MAX_CVS) {
    await deleteCv(stream.id);
    throw gone ? unauthorized() : tooMany();
  }
  return findCv(stream.id);
}

export async function findCv(id) {
  const [file] = await bucket().find({ _id: new mongoose.Types.ObjectId(String(id)) }).toArray();
  if (!file) throw notFound('File');
  return file;
}
export const listCvs = (owner) => bucket().find({ 'metadata.owner': owner }).sort({ uploadDate: -1 }).toArray();
export const openCv = (id) => bucket().openDownloadStream(id);
export const deleteCv = (id) => bucket().delete(id);
export const cvName = (f) => f.metadata.name ?? f.filename;
export const cvView = (f) => ({ id: String(f._id), name: cvName(f), size: f.length, uploadedAt: f.uploadDate });
export const cvScan = (f) => f?.metadata.scan ?? 'not_scanned';
export async function cvScans(ids) {
  const files = await bucket().find({ _id: { $in: ids } }).toArray();
  return new Map(files.map((f) => [String(f._id), { state: cvScan(f), at: f.metadata.scannedAt ?? null }]));
}

/** Scans files stored before a scanner was set up, or all of them again with newer virus
    definitions. Infected files are kept but can no longer be opened. */
export async function scanStoredCvs(scanner, { all = false } = {}) {
  const counts = { clean: 0, infected: 0 };
  for (const f of await bucket().find({ 'metadata.scan': { $nin: all ? ['infected'] : ['clean', 'infected'] } }).toArray()) {
    const scan = await scanFile(Buffer.concat(await openCv(f._id).toArray()), scanner);
    await mongoose.connection.db.collection('cvs.files').updateOne({ _id: f._id }, { $set: { 'metadata.scan': scan, 'metadata.scannedAt': new Date() } });
    counts[scan] = (counts[scan] ?? 0) + 1;
  }
  return counts;
}
