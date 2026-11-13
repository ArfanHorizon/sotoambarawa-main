import React, { useState, useEffect, useMemo } from 'react';
import { EXPENSE_CATEGORIES } from '../constants';
import { fetchWithAuth } from '../api';
import Button from '../components/Button';
import Modal from '../components/Modal';
import { Search, Plus, Trash2, Calendar, Receipt, DollarSign, Wallet, RefreshCw } from 'lucide-react';

const ExpensesPage: React.FC = () => {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({ description: '', amount: '', category: '', date: new Date().toISOString().split('T')[0] });
  const [filterCategory, setFilterCategory] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchExpenses = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetchWithAuth('/api/expenses');
      if (res.ok) setExpenses(await res.json());
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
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
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [expenses, filterCategory, dateRange]);

  const totalFiltered = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  const handleSave = async () => {
    if (!form.description || !form.amount) {
      alert('Harap isi deskripsi dan jumlah');
      return;
    }
    try {
      const res = await fetchWithAuth('/api/expenses', {
        method: 'POST',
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
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Gagal menyimpan pengeluaran');
      }
    } catch (err) {
      alert('Gagal menyimpan pengeluaran');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Hapus pencatatan pengeluaran ini?')) return;
    try {
      const res = await fetchWithAuth(`/api/expenses/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchExpenses();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Gagal menghapus pengeluaran');
      }
    } catch (err) {
      alert('Gagal menghapus');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500 font-medium">Memuat catatan pengeluaran...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6 bg-white/80 backdrop-blur-xl p-5 rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100">
        
        {/* Total Badge */}
        <div className="flex items-center gap-4 bg-red-50 p-3 pr-6 rounded-2xl border border-red-100/50">
          <div className="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
            <Wallet size={24} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-red-800/60 uppercase tracking-widest mb-0.5">Total Pengeluaran (Filter)</p>
            <p className="text-2xl font-black text-red-600 tracking-tight">Rp {totalFiltered.toLocaleString('id-ID')}</p>
          </div>
        </div>

        <div className="flex-1 w-full xl:w-auto flex flex-col md:flex-row items-center justify-end gap-3">
          {/* Search */}
          <div className="relative w-full md:w-64">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search size={18} className="text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Cari deskripsi..."
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              className="bg-gray-50 border-none text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-emerald-500/20 focus:bg-white block w-full pl-11 p-3 transition-all"
            />
          </div>

          <div className="hidden md:block w-px h-8 bg-gray-200 mx-2"></div>

          {/* Date Filter */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <Calendar size={18} className="text-gray-400 hidden sm:block" />
            <input 
              type="date" 
              value={dateRange.start} 
              onChange={e => setDateRange({ ...dateRange, start: e.target.value })} 
              className="bg-gray-50 border-none text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 w-full md:w-auto p-2.5 transition-all outline-none"
            />
            <span className="text-gray-400 font-medium">—</span>
            <input 
              type="date" 
              value={dateRange.end} 
              onChange={e => setDateRange({ ...dateRange, end: e.target.value })} 
              className="bg-gray-50 border-none text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 w-full md:w-auto p-2.5 transition-all outline-none"
            />
          </div>

          <button 
            onClick={fetchExpenses}
            className={`hidden md:block p-3 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 transition-all ml-1 ${isRefreshing ? 'animate-spin' : ''}`}
            title="Muat Ulang"
          >
            <RefreshCw size={18} />
          </button>
          
          <button 
            onClick={() => setIsModalOpen(true)}
            className="w-full md:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-red-500 to-rose-500 hover:from-red-600 hover:to-rose-600 text-white px-5 py-3 rounded-2xl font-bold shadow-lg shadow-red-500/30 transition-all active:scale-95 whitespace-nowrap"
          >
            <Plus size={20} />
            Catat Pengeluaran
          </button>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-white rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-600">
            <thead className="text-[11px] text-gray-500 uppercase bg-gray-50/80 tracking-wider">
              <tr>
                <th className="px-6 py-5 font-bold rounded-tl-3xl">Tanggal</th>
                <th className="px-6 py-5 font-bold">Kategori & Deskripsi</th>
                <th className="px-6 py-5 font-bold text-right">Jumlah Keluar</th>
                <th className="px-6 py-5 font-bold text-center rounded-tr-3xl">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredExpenses.map(e => {
                const isCategorized = e.description?.startsWith('[');
                const categoryStr = isCategorized ? e.description.substring(1, e.description.indexOf(']')) : 'Lainnya';
                const descStr = isCategorized ? e.description.substring(e.description.indexOf(']') + 1).trim() : e.description;

                return (
                  <tr key={e.id_expense} className="bg-white hover:bg-red-50/30 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gray-50 flex flex-col items-center justify-center border border-gray-100 text-gray-600">
                          <span className="text-[10px] font-bold uppercase leading-none">{new Date(e.date).toLocaleDateString('id-ID', { month: 'short' })}</span>
                          <span className="text-sm font-black leading-none mt-0.5">{new Date(e.date).getDate()}</span>
                        </div>
                        <span className="font-medium text-gray-500 text-xs">{new Date(e.date).getFullYear()}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-gray-900 text-[15px]">{descStr}</div>
                      <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold uppercase tracking-wider text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                        {categoryStr}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="font-black text-red-600 text-[15px] bg-red-50 px-3 py-1.5 rounded-xl border border-red-100/50">
                        - Rp {(e.amount || 0).toLocaleString('id-ID')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => handleDelete(e.id_expense)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all" title="Hapus">
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredExpenses.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center py-16 text-gray-500">
                    <div className="flex flex-col items-center">
                      <Receipt size={48} className="text-gray-200 mb-3" />
                      <p className="font-medium text-gray-600">Tidak ada pengeluaran.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Catat Pengeluaran Baru">
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
          
          <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 space-y-4">
            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Jumlah Nominal <span className="text-red-500">*</span></label>
              <div className="relative">
                <span className="absolute left-4 top-2.5 text-gray-500 text-sm font-bold">Rp</span>
                <input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-base rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 pl-12 shadow-sm font-black" placeholder="50000" required />
              </div>
            </div>
            
            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Kategori <span className="text-red-500">*</span></label>
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 shadow-sm" required>
                <option value="">-- Pilih Kategori --</option>
                {EXPENSE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>

            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Deskripsi / Keterangan <span className="text-red-500">*</span></label>
              <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 shadow-sm" placeholder="Contoh: Beli sabun cuci piring" required />
            </div>

            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Tanggal Pengeluaran</label>
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 shadow-sm" required />
            </div>
          </div>

          <div className="flex justify-end pt-4 gap-3 border-t mt-6">
            <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">
              Batal
            </button>
            <button type="submit" className="px-5 py-2.5 text-sm font-bold text-white bg-red-500 hover:bg-red-600 rounded-xl shadow-md shadow-red-500/30 transition-colors">
              Simpan Pengeluaran
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ExpensesPage;