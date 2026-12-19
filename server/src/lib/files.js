import mongoose from 'mongoose';
import { badRequest, notFound } from './errors.js';

/** CVs live in a private store. They are only ever sent through a permission-checked route. */
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'cvs' });
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Trusts the file's own contents, not the name or type the browser claims. */
export function detectCvType(buffer) {
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return { type: 'application/pdf', ext: 'pdf' };
  const isZip = buffer.length > 4 && buffer.readUInt32LE(0) === 0x04034b50;
  if (isZip && buffer.includes('word/document.xml') && buffer.includes('[Content_Types].xml')) return { type: DOCX, ext: 'docx' };
  throw badRequest('Please upload your CV as a PDF or Word (.docx) file.', 'BAD_FILE_TYPE');
}

export async function saveCv(owner, file) {
  const { type, ext } = detectCvType(file.buffer);
  const base = file.originalname.replace(/\.[^.]*$/, '').replace(/[^\w .-]+/g, '_').trim().slice(0, 80) || 'cv';
  const stream = bucket().openUploadStream(`${base}.${ext}`, { metadata: { owner, type } });
  await new Promise((resolve, reject) => {
    stream.once('finish', resolve);
    stream.once('error', reject);
    stream.end(file.buffer);
  });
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
export const cvView = (f) => ({ id: String(f._id), name: f.filename, size: f.length, uploadedAt: f.uploadDate });
