const API_BASE = import.meta.env.VITE_API_BASE || '/api';

function getCartSessionKey() {
  let key = localStorage.getItem('novacart_cart_session');
  if (!key) {
    key = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('novacart_cart_session', key);
  }
  return key;
}

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request(path, options = {}) {
  const token = localStorage.getItem('novacart_token');
  const headers = {
    'Content-Type': 'application/json',
    'X-Cart-Session': getCartSessionKey(),
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const config = {
    method: options.method || 'GET',
    headers,
    credentials: 'include',
  };

  if (options.body !== undefined) {
    config.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }

  const response = await fetch(`${API_BASE}${path}`, config);
  const newCartSession = response.headers.get('X-Cart-Session');
  if (newCartSession) {
    localStorage.setItem('novacart_cart_session', newCartSession);
  }

  let json = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    json = await response.json();
  }

  if (!response.ok) {
    const errMsg = json?.message || `Request failed with status ${response.status}`;
    throw new ApiError(errMsg, response.status, json);
  }

  return {
    ...json,
    cache: {
      status: response.headers.get('X-Cache'),
      ttl: response.headers.get('X-Cache-TTL'),
      store: response.headers.get('X-Cache-Store'),
    },
  };
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};

export { ApiError, getCartSessionKey };
