import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { deflateRawSync } from 'node:zlib';
import { config } from '../src/config.js';
import { cvScan, findCv, listCvs, saveCv, scanStoredCvs } from '../src/lib/files.js';
import { AuditLog, User } from '../src/models/index.js';
import { PDF, applyTo, fails, liveJob, ok, setup, signedIn, uploadCv } from './helpers.js';

setup();

/** A small Word file. Parts can be added or replaced. */
function docx(parts = {}, { unpackedSize, encrypted } = {}) {
  const all = { '[Content_Types].xml': '<Types/>', 'word/document.xml': '<w:document/>', ...parts };
  const local = []; const central = []; let offset = 0;
  for (const [name, text] of Object.entries(all)) {
    const raw = Buffer.from(text); const data = deflateRawSync(raw); const n = Buffer.from(name);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0); common.writeUInt16LE(encrypted ? 1 : 0, 2); common.writeUInt16LE(8, 4);
    common.writeUInt32LE(data.length, 14); common.writeUInt32LE(unpackedSize ?? raw.length, 18); common.writeUInt16LE(n.length, 22);
    local.push(Buffer.from('PK\x03\x04', 'latin1'), common, n, data);
    const extra = Buffer.alloc(14); extra.writeUInt32LE(offset, 10);
    central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, extra, n);
    offset += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central); const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(Object.keys(all).length, 8); end.writeUInt16LE(Object.keys(all).length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, dir, end]);
}

test('a normal Word file is accepted and stored under a random name', async () => {
  const c = await signedIn('candidate');
  const { cv } = await ok(uploadCv(c, docx(), 'Awa Ceesay CV.docx'), 201);
  assert.equal(cv.name, 'Awa Ceesay CV.docx');
  const file = await findCv(cv.id);
  assert.match(file.filename, /^[0-9a-f-]{36}\.docx$/);
  assert.equal(cvScan(file), 'not_scanned'); // never called clean without a scan
});

test('the name and the contents must agree', async () => {
  const c = await signedIn('candidate');
  for (const [buffer, name] of [[PDF, 'cv.docx'], [docx(), 'cv.pdf'], [PDF, 'cv.pdf.exe'], [PDF, 'cv'], [docx(), 'cv.docm'], [PDF, 'cv.html']]) {
    await fails(uploadCv(c, buffer, name), 400, 'BAD_FILE_TYPE');
  }
});

test('macros, scripts, attachments and tricks in files are refused', async () => {
  const c = await signedIn('candidate');
  const pdf = (text) => Buffer.from(`%PDF-1.4\n${text}\n%%EOF`);
  for (const [buffer, name, code] of [
    [docx({ 'word/vbaProject.bin': 'x' }), 'a.docx', 'UNSAFE_FILE'],
    [docx({ 'word/embeddings/oleObject1.bin': 'x' }), 'a.docx', 'UNSAFE_FILE'],
    [docx({ 'word/run.exe': 'x' }), 'a.docx', 'UNSAFE_FILE'],
    [docx({ '[Content_Types].xml': 'application/vnd.ms-word.document.macroEnabled.main+xml' }), 'a.docx', 'UNSAFE_FILE'],
    [docx({ 'word/_rels/settings.xml.rels': '<Relationship Type="x/attachedTemplate" Target="https://evil.example/a.dotm" TargetMode="External"/>' }), 'a.docx', 'UNSAFE_FILE'],
    [docx({ '../../escape.xml': 'x' }), 'a.docx', 'BAD_FILE'],
    [docx({}, { unpackedSize: 90 * 1024 * 1024 }), 'a.docx', 'BAD_FILE'], // claims to unpack to 180 MB
    [docx({}, { encrypted: true }), 'a.docx', 'BAD_FILE'],
    [docx().subarray(0, -30), 'a.docx', 'BAD_FILE'],
    [pdf('<< /S /JavaScript /JS (app.alert(1)) >>'), 'a.pdf', 'UNSAFE_FILE'],
    [pdf('<< /S /Launch >>'), 'a.pdf', 'UNSAFE_FILE'],
    [pdf('<< /EmbeddedFiles 1 0 R >>'), 'a.pdf', 'UNSAFE_FILE'],
    [Buffer.from('%PDF-1.4 cut off'), 'a.pdf', 'BAD_FILE'],
  ]) await fails(uploadCv(c, buffer, name), 400, code);
  assert.equal((await listCvs(c.user._id)).length, 0);
});

test('uploads sent together cannot pass the limit of five', async () => {
  const c = await signedIn('candidate');
  await Promise.all(Array.from({ length: 9 }, () => uploadCv(c)));
  assert.ok((await listCvs(c.user._id)).length <= 5);
});

test('an upload that finishes after the account is deleted leaves nothing behind', async () => {
  const c = await signedIn('candidate');
  await User.deleteOne({ _id: c.user._id });
  await assert.rejects(saveCv(c.user._id, { originalname: 'cv.pdf', buffer: PDF }), /sign in/);
  assert.equal((await listCvs(c.user._id)).length, 0);
});

test('an employer opening a CV is recorded', async () => {
  const [employer, admin, c] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const { cv } = await applyTo(await liveJob(employer, admin), c);
  await ok(c.get(`/cvs/${cv.id}`));
  assert.equal(await AuditLog.countDocuments({ action: 'cv.open', targetId: cv.id }), 0);
  const res = await employer.get(`/cvs/${cv.id}`);
  assert.match(res.headers['content-security-policy'], /sandbox/);
  assert.equal(await AuditLog.countDocuments({ action: 'cv.open', targetId: cv.id, actor: employer.user._id }), 1);
});

/** Speaks the ClamAV protocol. It is a stand-in: these tests do not run the real scanner. */
async function fakeScanner(answer, run) {
  const received = [];
  const server = createServer((socket) => {
    let data = Buffer.alloc(0);
    socket.on('data', (d) => {
      data = Buffer.concat([data, d]);
      if (!data.subarray(-4).equals(Buffer.alloc(4))) return;
      assert.equal(data.subarray(0, 10).toString(), 'zINSTREAM\0');
      const parts = [];
      for (let at = 10; ;) { const n = data.readUInt32BE(at); at += 4; if (!n) break; parts.push(data.subarray(at, at += n)); }
      const file = Buffer.concat(parts); received.push(file);
      socket.end(answer(file));
    });
    socket.on('error', () => {});
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  config.scanner = { host: '127.0.0.1', port: server.address().port };
  try { await run(received); } finally { config.scanner = null; await new Promise((done) => { server.close(done); }); }
}

test('with a scanner, infected files are refused and others are marked as checked', async () => {
  const c = await signedIn('candidate');
  await fakeScanner((f) => (f.includes('virus') ? 'stream: Made-Up-Test FOUND\0' : 'stream: OK\0'), async (received) => {
    const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200_000, 'a'), Buffer.from('%%EOF')]);
    const { cv } = await ok(uploadCv(c, big), 201);
    assert.equal(cvScan(await findCv(cv.id)), 'clean');
    assert.ok(received[0].equals(big)); // the scanner saw every byte
    await fails(uploadCv(c, Buffer.from('%PDF-1.4 virus %%EOF')), 400, 'INFECTED_FILE');
    assert.equal((await listCvs(c.user._id)).length, 1);
  });
});

test('if the scanner fails or gives an odd answer, nothing is stored', async () => {
  const c = await signedIn('candidate');
  for (const reply of ['INSTREAM size limit exceeded. ERROR\0', '', 'stream: OK but not really\0']) {
    await fakeScanner(() => reply, () => fails(uploadCv(c), 503, 'SCAN_UNAVAILABLE'));
  }
  config.scanner = { host: '127.0.0.1', port: 1 };
  try { await fails(uploadCv(c), 503, 'SCAN_UNAVAILABLE'); } finally { config.scanner = null; }
  assert.equal((await listCvs(c.user._id)).length, 0);
});

test('older files can be scanned later, and an infected one can no longer be opened', async () => {
  const [employer, admin, c] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const { cv } = await ok(uploadCv(c, Buffer.from('%PDF-1.4 virus %%EOF')), 201);
  await ok(c.post(`/applications/jobs/${job.id}`, { cvId: cv.id }), 201);
  const state = async () => (await ok(employer.get(`/applications/received/${job.id}`))).items[0].cvScan;
  assert.equal(await state(), 'not_scanned');
  await fakeScanner((f) => (f.includes('virus') ? 'stream: Made-Up-Test FOUND\0' : 'stream: OK\0'), async () => {
    assert.equal((await scanStoredCvs(config.scanner)).infected, 1);
  });
  assert.equal(await state(), 'infected');
  for (const who of [employer, c]) await fails(who.get(`/cvs/${cv.id}`), 403, 'INFECTED_FILE');
});
