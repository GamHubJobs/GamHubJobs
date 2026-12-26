// On GitHub, shows the name and message of each failed test on the run's page itself (the full log needs a sign-in).
// It only adds lines to the output: which tests run, and whether they pass, is not affected.
const safe = (s) => String(s).replace(/\u001b\[[0-9;]*m/g, '').replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A');
export default async function* (events) {
  for await (const { type, data } of events) {
    if (type !== 'test:fail' || data.details?.error?.failureType === 'subtestsFailed') continue;
    const e = data.details?.error, cause = e?.cause ?? e;
    const at = String(cause?.stack || '').split('\n').filter((l) => /\.test\.mjs|helpers\.mjs/.test(l)).slice(0, 3).join('\n');
    yield `::error title=${safe(data.name).replace(/[:,]/g, ' ')}::${safe(String(cause?.message ?? cause).slice(0, 700) + '\n' + at)}\n`;
  }
}
