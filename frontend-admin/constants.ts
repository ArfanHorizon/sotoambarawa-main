export const API_URL = import.meta.env.VITE_API_URL || (window.location.port === '3000' || window.location.port === '5173' ? `${window.location.protocol}//${window.location.hostname}:3001` : window.location.origin);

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