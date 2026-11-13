import { API_URL } from './constants';

export const isTokenExpired = (token: string | null): boolean => {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    if (!payload.exp) return false;
    return Date.now() >= payload.exp * 1000;
  } catch (e) {
    return true;
  }
};

export const fetchWithAuth = async (endpoint: string, options: RequestInit = {}) => {
  const token = localStorage.getItem('token');

  if (token && isTokenExpired(token)) {
    console.warn('[AUTH] Admin token has expired');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('admin:session-expired'));
    }
    return new Response(JSON.stringify({ error: 'Token invalid or expired' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401 || response.status === 403) {
    console.warn('[AUTH] Unauthorized access (401/403) on admin:', endpoint);
    try {
      const clone = response.clone();
      const errData = await clone.json();
      const errMsg = (errData && errData.error) ? String(errData.error).toLowerCase() : '';
      if (
        errMsg.includes('token') ||
        errMsg.includes('expired') ||
        errMsg.includes('invalid') ||
        response.status === 401
      ) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('admin:session-expired'));
        }
      }
    } catch (_) {}
  }

  return response;
};

