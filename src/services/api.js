const DEFAULT_API_BASE_URL = 'http://10.0.2.2:4000';

let apiBaseUrl = DEFAULT_API_BASE_URL;

export const setApiBaseUrl = url => {
  apiBaseUrl = String(url || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
};

export const getApiBaseUrl = () => apiBaseUrl;

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }

  if (!response.ok) {
    const message =
      (data && (data.error || data.message)) ||
      `Request failed with status ${response.status}`;
    const requestError = new Error(message);
    requestError.status = response.status;
    throw requestError;
  }

  return data;
}

export const register = (email, password) =>
  request('/api/auth/register', {
    method: 'POST',
    body: { email, password },
  });

export const login = (email, password) =>
  request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });

export const fetchLists = token => request('/api/lists', { token });

export const saveLists = (token, blocklist, whitelist) =>
  request('/api/lists', {
    method: 'PUT',
    token,
    body: { blocklist, whitelist },
  });

export default {
  DEFAULT_API_BASE_URL,
  setApiBaseUrl,
  getApiBaseUrl,
  register,
  login,
  fetchLists,
  saveLists,
};
