// Runs against a real ClamAV, never a stand-in. Start clamd first, then for example:
//   CLAMAV_HOST=127.0.0.1:3310 npm run test:scanner
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, crc32 } from 'node:zlib';
import { config } from '../../src/config.js';
import { scanFile, scannerVersion } from '../../src/lib/cv-check.js';
import { EICAR } from '../../src/lib/eicar.js';
import { listCvs, scanStoredCvs } from '../../src/lib/files.js';
import { PDF, fails, liveJob, ok, setup, signedIn, uploadCv } from '../helpers.js';

assert.ok(config.scanner, 'Set CLAMAV_HOST to a running ClamAV');
setup();

/** A zip file, which is also what a Word document is. */
function zip(files) {
  const parts = []; const central = []; let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content); const packed = deflateRawSync(data); const n = Buffer.from(name);
    const head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0); head.writeUInt16LE(8, 4); head.writeUInt32LE(crc32(data), 10); head.writeUInt32LE(packed.length, 14); head.writeUInt32LE(data.length, 18); head.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04'), head, n, packed]);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(offset, 10);
    central.push(Buffer.concat([Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), head, tail, n]));
    parts.push(local); offset += local.length;
  }
  const dir = Buffer.concat(central); const end = Buffer.alloc(22); end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(central.length, 8); end.writeUInt16LE(central.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}
const word = (extra = {}) => zip({ '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>', 'word/document.xml': '<w:document>Made-up CV</w:document>', ...extra });

test('a real scanner answers, with virus definitions', async () => {
  const version = await scannerVersion();
  console.log(`# ${version}`);
  assert.match(version, /^ClamAV \d+\.\d+\.\d+\/\d+\//); // "/number/" is the version of its definitions
});

test('clean files pass, and the standard test virus is found, also inside a Word file', async () => {
  assert.equal(await scanFile(PDF), 'clean');
  assert.equal(await scanFile(word()), 'clean');
  assert.equal(await scanFile(EICAR), 'infected');
  assert.equal(await scanFile(word({ 'word/media/image1.png': EICAR })), 'infected');
  assert.equal(await scanFile(Buffer.alloc(config.maxCvBytes, 'a')), 'clean'); // the largest file we accept
});

test('through the website: a clean CV is stored as scanned, an infected one is refused and not stored', async () => {
  const [employer, admin, c] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const { cv } = await ok(uploadCv(c), 201);
  await ok(uploadCv(c, word(), 'cv.docx'), 201);
  await fails(uploadCv(c, word({ 'word/media/image1.png': EICAR }), 'bad.docx'), 400);
  assert.deepEqual((await listCvs(c.user._id)).map((f) => f.metadata.scan), ['clean', 'clean']);
  const job = await liveJob(employer, admin);
  await ok(c.post(`/applications/jobs/${job.id}`, { cvId: cv.id }), 201);
  const [a] = (await ok(employer.get(`/applications/received/${job.id}`))).items;
  assert.equal(a.cvScan, 'clean'); assert.ok(a.cvScannedAt);
  assert.equal((await ok(admin.get('/admin/policies'))).scanner.state, 'working');
});

test('many files at once', async () => {
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => scanFile(i % 2 ? EICAR : PDF)));
  assert.deepEqual(results, Array.from({ length: 20 }, (_, i) => (i % 2 ? 'infected' : 'clean')));
});

test('when the scanner is gone, uploads are refused and nothing is stored', async () => {
  const c = await signedIn('candidate'); const real = config.scanner;
  config.scanner = { host: '127.0.0.1', port: 9 };
  try { await fails(uploadCv(c), 503, 'SCAN_UNAVAILABLE'); } finally { config.scanner = real; }
  assert.equal((await listCvs(c.user._id)).length, 0);
  await ok(uploadCv(c), 201);
  console.log('#', JSON.stringify(await scanStoredCvs(real, { all: true })));
});
