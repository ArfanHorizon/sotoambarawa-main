import React, { useState, useEffect, useMemo } from 'react';
import { API_URL, EXPENSE_CATEGORIES } from '../constants';
import Button from '../components/Button';
import Modal from '../components/Modal';
import TrashIcon from '../components/icons/TrashIcon';

const ExpensesPage: React.FC = () => {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({ description: '', amount: '', category: '', date: new Date().toISOString().split('T')[0] });
  const [filterCategory, setFilterCategory] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  const fetchExpenses = async () => {
    try {
      const res = await fetch(`${API_URL}/api/expenses`);
      if (res.ok) setExpenses(await res.json());
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchExpenses(); }, []);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      if (filterCategory && e.description && !e.description.toLowerCase().includes(filterCategory.toLowerCase())) return false;
      const d = new Date(e.date);
      if (dateRange.start && d < new Date(`${dateRange.start}T00:00:00`)) return false;
      if (dateRange.end) {
        const end = new Date(`${dateRange.end}T23:59:59`);
        if (d > end) return false;
      }
      return true;
    });
  }, [expenses, filterCategory, dateRange]);

  const totalFiltered = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  const handleSave = async () => {
    if (!form.description || !form.amount) {
      alert('Harap isi deskripsi dan jumlah');
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: `${form.category ? `[${form.category}] ` : ''}${form.description}`,
          amount: Number(form.amount),
          date: form.date
        })
      });
      if (res.ok) {
        setIsModalOpen(false);
        setForm({ description: '', amount: '', category: '', date: new Date().toISOString().split('T')[0] });
        fetchExpenses();
      }
    } catch (err) {
      alert('Gagal menyimpan pengeluaran');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Hapus pengeluaran ini?')) return;
    try {
      const res = await fetch(`${API_URL}/api/expenses/${id}`, { method: 'DELETE' });
      if (res.ok) fetchExpenses();
    } catch (err) {
      alert('Gagal menghapus');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><p className="text-gray-400 text-sm">Memuat pengeluaran...</p></div>;
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Filter Tanggal</label>
          <div className="flex items-center space-x-2">
            <input type="date" value={dateRange.start} onChange={e => setDateRange({ ...dateRange, start: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5"/>
            <span className="text-gray-500">—</span>
            <input type="date" value={dateRange.end} onChange={e => setDateRange({ ...dateRange, end: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5"/>
          </div>
        </div>
        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Cari Deskripsi</label>
          <input type="text" placeholder="Cari..." value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5"/>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500 mb-1">Total Pengeluaran Terpilih</p>
          <p className="text-2xl font-bold text-gray-800">Rp {totalFiltered.toLocaleString('id-ID')}</p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => setIsModalOpen(true)}>+ Buat Pengeluaran</Button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm text-left text-gray-600">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50">
            <tr>
              <th className="px-6 py-4 font-semibold">Tanggal</th>
              <th className="px-6 py-4 font-semibold">Deskripsi</th>
              <th className="px-6 py-4 font-semibold text-right">Jumlah</th>
              <th className="px-6 py-4 font-semibold text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredExpenses.map(e => (
              <tr key={e.id_expense} className="bg-white border-b hover:bg-gray-50">
                <td className="px-6 py-4">{new Date(e.date).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' })}</td>
                <td className="px-6 py-4 font-medium text-gray-900">{e.description}</td>
                <td className="px-6 py-4 text-right font-semibold text-red-600">Rp {(e.amount || 0).toLocaleString('id-ID')}</td>
                <td className="px-6 py-4 text-center">
                  <button onClick={() => handleDelete(e.id_expense)} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-100 rounded-full transition-colors">
                    <TrashIcon className="w-4 h-4"/>
                  </button>
                </td>
              </tr>
            ))}
            {filteredExpenses.length === 0 && (
              <tr><td colSpan={4} className="text-center py-10 text-gray-500">Tidak ada pengeluaran.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Buat Pengeluaran Baru">
        <form className="space-y-4 pt-2" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
          <div>
            <label className="block mb-1 text-sm font-medium text-gray-900">Jumlah Pengeluaran</label>
            <input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5" placeholder="450000" required />
          </div>
          <div>
            <label className="block mb-1 text-sm font-medium text-gray-900">Kategori</label>
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5">
              <option value="">Pilih Kategori</option>
              {EXPENSE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          <div>
            <label className="block mb-1 text-sm font-medium text-gray-900">Deskripsi</label>
            <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5" placeholder="Contoh: Listrik Bulanan" required />
          </div>
          <div>
            <label className="block mb-1 text-sm font-medium text-gray-900">Tanggal</label>
            <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5" />
          </div>
          <div className="flex justify-end pt-4 space-x-3 border-t mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ExpensesPage;