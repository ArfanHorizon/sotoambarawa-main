const isLocal = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' || 
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.startsWith('192.168.') ||
  window.location.hostname.startsWith('10.')
);
const _rawApi = import.meta.env?.VITE_API_URL || (isLocal ? 'http://localhost:3001' : 'https://soto-backend.vercel.app');
export const API = (_rawApi.startsWith('http') ? _rawApi : `https://${_rawApi}`).replace(/\/$/, '');

/**
 * Check if a JWT token string has expired
 */
export const isTokenExpired = (token) => {
  if (!token || typeof token !== 'string') return true;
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

/**
 * Dispatch session expired event so UI can show a clean modal instead of browser alert
 */
export const triggerSessionExpired = (reason = 'Sesi login Anda telah berakhir') => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app:session-expired', {
      detail: { message: reason }
    }));
  }
};

export const fetchWithAuth = async (endpoint, options = {}) => {
  const token = localStorage.getItem('token');

  // Proactively catch expired token before making the call
  if (token && isTokenExpired(token)) {
    console.warn('[AUTH] Token locally detected as expired');
    triggerSessionExpired('Sesi login telah kedaluwarsa. Silakan masuk kembali.');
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

  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401 || response.status === 403) {
    console.warn('[AUTH] Unauthorized access (401/403) on:', endpoint);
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
        triggerSessionExpired('Sesi login telah berakhir atau tidak valid. Silakan masuk kembali.');
      }
    } catch (_) {
      triggerSessionExpired('Sesi login telah berakhir. Silakan masuk kembali.');
    }
  }

  return response;
};
