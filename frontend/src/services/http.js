// The one place that talks to the API. Every service file builds on these four calls.
let askForCode = null;
/** Registers what to do when an administrator must enter a code: a function that resolves to true once they have. */
export const onCodeNeeded = (ask) => { askForCode = ask; return () => { askForCode = null; }; };

/** Calls the API. Throws an Error with a message that can be shown to the user. */
export async function request(path, { method = 'GET', body, file, asked } = {}) {
  const headers = { 'X-GHJ-Client': 'web' };
  let payload;
  if (file) { payload = new FormData(); payload.append('file', file); }
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: payload });
  } catch {
    throw new Error('No connection. Please check your internet and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const { message = 'Something went wrong. Please try again.', code, details } = data?.error ?? {};
    if (code === 'CONFIRM_CODE' && askForCode && !asked && await askForCode()) return request(path, { method, body, file, asked: true });
    throw Object.assign(new Error(message), { status: res.status, code, details });
  }
  return data;
}
export const get = (path) => request(path);
export const post = (path, body = {}) => request(path, { method: 'POST', body });
export const put = (path, body) => request(path, { method: 'PUT', body });
export const patch = (path, body) => request(path, { method: 'PATCH', body });
export const del = (path) => request(path, { method: 'DELETE' });
export const upload = (path, file) => request(path, { method: 'POST', file });

/** "?a=1&b=2" from the values that are set. */
export const query = (params = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return q.size ? `?${q}` : '';
};
export const enc = encodeURIComponent;
