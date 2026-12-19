// Scans CVs that were stored before the virus scanner was set up. usage: npm run scan-cvs
import { assertConfig, config, databaseProblems } from '../config.js';
import { connect, disconnect } from '../db.js';
import { scanStoredCvs } from '../lib/files.js';

assertConfig(config, databaseProblems);
if (!config.scanner) throw new Error('Set CLAMAV_HOST first');
await connect(config.mongoUri);
console.log(await scanStoredCvs(config.scanner));
await disconnect();
