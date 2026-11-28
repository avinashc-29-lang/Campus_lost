/**
 * Thin Fetch API wrapper used by every page script.
 * Uses async/await, attaches the JWT as an "Authorization: Bearer" header and
 * normalises errors into Error objects carrying the HTTP status and the
 * server's JSON payload.
 */
const BASE = '/api';
const TOKEN_KEY = 'lf_token';

export const tokenStore = {
  get() {
    return localStorage.getItem(TOKEN_KEY) || '';
  },
  set(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
  }
};

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

async function request(path, { method = 'GET', body, isForm = false, auth = true } = {}) {
  const options = { method, headers: {} };

  const token = tokenStore.get();
  if (auth && token) options.headers.Authorization = `Bearer ${token}`;

  if (body !== undefined && body !== null) {
    if (isForm) {
      options.body = body; // FormData: let the browser set the boundary
    } else {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
  }

  let response;
  try {
    response = await fetch(BASE + path, options);
  } catch (networkError) {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0, null);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch (_) {
    payload = null;
  }

  if (!response.ok) {
    const message = (payload && payload.message) || `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }
  return payload;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  upload: (path, formData) => request(path, { method: 'POST', body: formData, isForm: true }),

  /* --------------------------- auth helpers --------------------------- */
  me: () => request('/auth/me'),
  login: async (email, password) => {
    const res = await request('/auth/login', { method: 'POST', body: { email, password }, auth: false });
    tokenStore.set(res.token);
    return res;
  },
  register: async (payload) => {
    const res = await request('/auth/register', { method: 'POST', body: payload, auth: false });
    tokenStore.set(res.token);
    return res;
  },
  logout: async () => {
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      tokenStore.clear();
    }
  },

  /* ----------------------------- items -------------------------------- */
  listItems: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') qs.set(key, value);
    });
    const query = qs.toString();
    return request(`/items${query ? `?${query}` : ''}`);
  },
  getItem: (id) => request(`/items/${id}`),
  similarItems: (id) => request(`/items/${id}/similar`),
  createItem: (payload) => request('/items', { method: 'POST', body: payload }),
  updateItem: (id, payload) => request(`/items/${id}`, { method: 'PUT', body: payload }),
  deleteItem: (id) => request(`/items/${id}`, { method: 'DELETE' }),
  itemMeta: () => request('/items/meta'),

  /* ----------------------------- claims ------------------------------- */
  createClaim: (itemId, payload) => request(`/items/${itemId}/claims`, { method: 'POST', body: payload }),
  myClaims: () => request('/claims/mine'),
  receivedClaims: () => request('/claims/received'),
  reviewClaim: (claimId, payload) => request(`/claims/${claimId}`, { method: 'PATCH', body: payload }),
  withdrawClaim: (claimId) => request(`/claims/${claimId}`, { method: 'DELETE' }),

  /* --------------------------- dashboards ----------------------------- */
  dashboard: () => request('/dashboard/summary'),
  adminStats: () => request('/admin/stats'),
  adminUsers: () => request('/admin/users'),
  adminClaims: (status) => request(`/admin/claims${status && status !== 'all' ? `?status=${status}` : ''}`),
  adminSetStatus: (itemId, status) => request(`/admin/items/${itemId}/status`, { method: 'PATCH', body: { status } })
};
