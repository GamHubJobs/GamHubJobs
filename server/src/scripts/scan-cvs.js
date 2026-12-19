// Scans CVs that were stored before the virus scanner was set up. usage: npm run scan-cvs
// With --all it scans every file again, for viruses that were unknown when the file arrived.
import { assertConfig, config, databaseProblems } from '../config.js';
import { connect, disconnect } from '../db.js';
import { scanStoredCvs } from '../lib/files.js';

assertConfig(config, databaseProblems);
if (!config.scanner) throw new Error('Set CLAMAV_HOST first');
await connect(config.mongoUri);
console.log(await scanStoredCvs(config.scanner, { all: process.argv[2] === '--all' }));
await disconnect();
