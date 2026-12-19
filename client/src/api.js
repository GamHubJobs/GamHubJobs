/** Calls the API. Throws an Error with a message that can be shown to the user. */
export async function api(path, { method = 'GET', body, file } = {}) {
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
    throw Object.assign(new Error(message), { status: res.status, code, details });
  }
  return data;
}
export const post = (path, body = {}) => api(path, { method: 'POST', body });
export const put = (path, body) => api(path, { method: 'PUT', body });

export const query = (params) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
  return q.size ? `?${q}` : '';
};
// Dates are stored as UTC days, and The Gambia is on UTC.
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
export const money = (n, currency = 'GMD') => (n ? `${currency} ${n.toLocaleString('en-GB')}` : 'Free');
