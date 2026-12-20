import { connect } from 'node:net';
import { inflateRawSync } from 'node:zlib';
import { config } from '../config.js';
import { ApiError, badRequest } from './errors.js';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const wrongType = () => badRequest('Please upload your CV as a PDF or Word (.docx) file.', 'BAD_FILE_TYPE');
const damaged = () => badRequest('This file looks damaged. Please save it again and retry.', 'BAD_FILE');
const unsafe = () => badRequest('This file contains scripts, macros or attached files. Please save it as a plain PDF and retry.', 'UNSAFE_FILE');

/* ── Word files are zip archives. This reads the list of contents without unpacking them. ── */
const MAX_ENTRIES = 2000;
const MAX_UNPACKED = 100 * 1024 * 1024; // a tiny file can claim to unpack to gigabytes
function zipEntries(b) {
  const from = Math.max(0, b.length - 65_557);
  const end = b.lastIndexOf('PK\x05\x06', undefined, 'latin1');
  if (end < from || end + 22 > b.length) throw damaged();
  const total = b.readUInt16LE(end + 10); const size = b.readUInt32LE(end + 12); let at = b.readUInt32LE(end + 16);
  if (!total || total > MAX_ENTRIES || at + size !== end) throw damaged();
  const entries = new Map(); let unpacked = 0;
  for (let i = 0; i < total; i++) {
    if (at + 46 > end || b.readUInt32LE(at) !== 0x02014b50) throw damaged();
    const [flags, method] = [b.readUInt16LE(at + 8), b.readUInt16LE(at + 10)];
    const [packed, full] = [b.readUInt32LE(at + 20), b.readUInt32LE(at + 24)];
    const nameEnd = at + 46 + b.readUInt16LE(at + 28);
    const name = b.toString('utf8', at + 46, nameEnd);
    unpacked += full;
    if (flags & 1 || unpacked > MAX_UNPACKED || entries.has(name) || /(^|[\\/])\.\.([\\/]|$)|^[\\/]|\\|\0|:/.test(name)) throw damaged();
    entries.set(name, { method, packed, offset: b.readUInt32LE(at + 42) });
    at = nameEnd + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  if (at !== end) throw damaged();
  return entries;
}
function readEntry(b, { method, packed, offset }) {
  if (offset + 30 > b.length || b.readUInt32LE(offset) !== 0x04034b50) throw damaged();
  const start = offset + 30 + b.readUInt16LE(offset + 26) + b.readUInt16LE(offset + 28);
  const data = b.subarray(start, start + packed);
  if (method === 0) return data.toString('utf8');
  if (method !== 8) throw damaged();
  try { return inflateRawSync(data, { maxOutputLength: 1024 * 1024 }).toString('utf8'); } catch { throw damaged(); }
}
function checkDocx(b) {
  const entries = zipEntries(b);
  const types = entries.get('[Content_Types].xml');
  if (!types || !entries.has('word/document.xml')) throw wrongType();
  const names = [...entries.keys()];
  if (names.some((n) => /vbaproject|vbadata|activex|\/embeddings\/|\.(exe|dll|scr|js|jse|vbs|vbe|bat|cmd|ps1|hta|lnk|jar|msi)$/i.test(n))) throw unsafe();
  if (/macroEnabled/i.test(readEntry(b, types))) throw unsafe();
  // A linked template is downloaded, with its macros, when the document is opened.
  const links = entries.get('word/_rels/settings.xml.rels');
  if (links && /attachedTemplate/i.test(readEntry(b, links)) && /TargetMode\s*=\s*["']External/i.test(readEntry(b, links))) throw unsafe();
}
/** Catches the plain cases. Content inside compressed parts of a PDF needs a real scanner. */
function checkPdf(b) {
  if (!b.subarray(-2048).includes('%%EOF')) throw damaged();
  if (/\/(JavaScript|Launch|EmbeddedFiles?|RichMedia)\b/.test(b.toString('latin1'))) throw unsafe();
}

/** Trusts the file's own contents. The name must agree with them. */
export function checkCv(buffer, originalName) {
  const ext = /\.([a-z0-9]+)$/i.exec(originalName)?.[1].toLowerCase();
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-' && ext === 'pdf') { checkPdf(buffer); return { type: 'application/pdf', ext }; }
  if (buffer.length > 22 && buffer.readUInt32LE(0) === 0x04034b50 && ext === 'docx') { checkDocx(buffer); return { type: DOCX, ext }; }
  throw wrongType();
}

/* ── Virus scan with ClamAV, a free scanner you run yourself ── */
function askClamAv({ host, port }, command, buffer) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port });
    let reply = '';
    const size = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
    socket.setTimeout(20_000, () => socket.destroy(new Error('no answer in time')));
    socket.on('connect', () => {
      socket.write(`z${command}\0`);
      if (!buffer) return;
      for (let i = 0; i < buffer.length; i += 65_536) { const part = buffer.subarray(i, i + 65_536); socket.write(size(part.length)); socket.write(part); }
      socket.write(size(0));
    });
    socket.on('data', (d) => { reply += d; });
    socket.on('error', reject);
    socket.on('close', () => resolve(reply.replace(/\0/g, '').trim()));
  });
}
/** "clean", "infected", or "not_scanned" when no scanner is set up. Throws if the scanner does
    not give a clear answer, so a broken scanner never lets a file through. */
export async function scanFile(buffer, scanner = config.scanner) {
  if (!scanner) return 'not_scanned';
  let reply;
  try { reply = await askClamAv(scanner, 'INSTREAM', buffer); } catch (err) { reply = `failed: ${err.message}`; }
  if (/^stream: OK$/.test(reply)) return 'clean';
  if (/ FOUND$/.test(reply)) return 'infected';
  console.error('[scan]', reply || 'empty answer');
  throw new ApiError(503, 'SCAN_UNAVAILABLE', 'We could not check this file right now. Please try again in a few minutes.');
}
/** The scanner's version and the date of its virus definitions. Throws if it does not answer. */
export async function scannerVersion(scanner = config.scanner) {
  const reply = await askClamAv(scanner, 'VERSION');
  if (!reply.startsWith('ClamAV')) throw new Error('The scanner did not answer');
  return reply;
}
