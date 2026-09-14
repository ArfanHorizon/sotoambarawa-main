const isLocal = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' || 
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.startsWith('192.168.') ||
  window.location.hostname.startsWith('10.')
);
const _rawApi = import.meta.env.VITE_API_URL || (isLocal ? 'http://localhost:3001' : 'https://soto-backend.vercel.app');
export const API = (_rawApi.startsWith('http') ? _rawApi : `https://${_rawApi}`).replace(/\/$/, '');

export const fetchWithAuth = async (endpoint, options = {}) => {
  const token = localStorage.getItem('token');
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
    console.warn('Unauthorized access');
  }

  return response;
};
