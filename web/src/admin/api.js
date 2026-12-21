/** Cliente da API do painel de administração (com o token do Keycloak em cada pedido). */
import { getToken } from './auth.js';

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `Erro ${status}`);
    this.status = status;
    this.body = body;
  }
}

async function request(method, url, { json, form, raw } = {}) {
  const headers = { Authorization: `Bearer ${await getToken()}` };
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const res = await fetch(`/api/admin${url}`, { method, headers, body });
  if (raw && res.ok) return res;
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  put: (url, json) => request('PUT', url, { json }),
  post: (url, json) => request('POST', url, { json: json ?? {} }),
  patch: (url, json) => request('PATCH', url, { json }),
  del: (url) => request('DELETE', url),
  upload: (url, file) => {
    const form = new FormData();
    form.append('file', file);
    return request('POST', url, { form });
  },
  download: (url) => request('GET', url, { raw: true }),
};
