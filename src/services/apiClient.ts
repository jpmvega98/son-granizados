export const AUTH_TOKEN_KEY = 'granizados_auth_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setAuthToken(token: string) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function clearAuthToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function getAuthHeaders(extraHeaders: HeadersInit = {}): HeadersInit {
  const token = getAuthToken();
  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const response = await fetch(input, {
    ...init,
    headers: getAuthHeaders(init.headers)
  });
  if (response.status === 401) {
    clearAuthToken();
    localStorage.removeItem('granizados_user');
    localStorage.removeItem('granizados_shift_id');
    window.dispatchEvent(new Event('auth_unauthorized'));
  }
  return response;
}
