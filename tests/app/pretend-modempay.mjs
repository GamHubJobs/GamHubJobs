// Loaded into the test server: sends what is meant for ModemPay to a pretend one in the test.
const real = globalThis.fetch;
globalThis.fetch = (url, options) => real(String(url).replace('https://api.modempay.com', 'http://127.0.0.1:4191'), options);
