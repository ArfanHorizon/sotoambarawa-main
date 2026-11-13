
export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  status: 'Tersedia' | 'Habis';
}

export interface TransactionItem {
  productId: number;
  quantity: number;
  price: number;
}

export interface Transaction {
  id: string;
  cashier: string;
  date: string;
  items: TransactionItem[];
  total: number;
  paymentMethod: 'Tunai' | 'Non-Tunai';
  type: 'Dine In' | 'Takeaway';
}

export type ExpenseCategory = 
  | 'Aset dan Perlengkapan'
  | 'Gaji Karyawan'
  | 'Internet'
  | 'Packing'
  | 'Pajak'
  | 'Pembelian Stok'
  | 'Pengiriman'
  | 'Promosi'
  | 'Sewa'
  | 'Tagihan Air'
  | 'Tagihan Listrik'
  | 'Tagihan Telepon'
  | 'Transportasi'
  | 'Lainnya';

export interface Expense {
    id: number;
    title: string;
    amount: number;
    category: ExpenseCategory;
    name: string;
    date: string;
    outlet: string;
}

export interface User {
    id_user: number;
    username: string;
    role: 'admin' | 'cashier' | string;
    createdAt?: string;
    updatedAt?: string;
}

export interface SalesData {
    name: string;
    total: number;
}