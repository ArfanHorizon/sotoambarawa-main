const _rawApi = import.meta.env.VITE_API_URL || 'https://soto-backend.vercel.app';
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