// Runs the older *-e2e.js scripts, which expect Linux Chrome and the "playwright" package.
// usage: node legacy-runner.cjs <script.js> [extra args]
const Module = require('module'); const path = require('path');
const { chromium } = require('playwright-core');
const launch = chromium.launch.bind(chromium);
chromium.launch = (o) => launch({ ...o, executablePath: process.env.CHROME_PATH, channel: process.env.CHROME_PATH ? undefined : 'chrome' });
// They also search source text for "\n", which Windows checkouts store as "\r\n".
const fs = require('fs'); const read = fs.readFileSync;
fs.readFileSync = (f, o) => { const d = read(f, o); return typeof d === 'string' ? d.replace(/\r\n/g, '\n') : d; };
const load = Module._load;
Module._load = (name, ...rest) => (name === 'playwright' ? { chromium } : load(name, ...rest));
const root = process.env.SITE_ROOT || path.resolve(__dirname, '..');
const [script, ...extra] = process.argv.slice(2);
process.argv = [process.argv[0], script, root, ...(extra.length ? extra : [path.join(__dirname, '.artifacts/legacy')])];
require(path.join(root, script));
