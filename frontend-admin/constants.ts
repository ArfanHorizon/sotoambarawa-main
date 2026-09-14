const isLocal = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' || 
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.startsWith('192.168.') ||
  window.location.hostname.startsWith('10.')
);
const _rawApi = import.meta.env.VITE_API_URL || (isLocal ? 'http://localhost:3001' : 'https://soto-backend.vercel.app');
export const API_URL = (_rawApi.startsWith('http') ? _rawApi : `https://${_rawApi}`).replace(/\/$/, '');

export const EXPENSE_CATEGORIES = [
  'Aset dan Perlengkapan',
  'Gaji Karyawan',
  'Internet',
  'Packing',
  'Pajak',
  'Pembelian Stok',
  'Pengiriman',
  'Promosi',
  'Sewa',
  'Tagihan Air',
  'Tagihan Listrik',
  'Tagihan Telepon',
  'Transportasi',
  'Lainnya',
];