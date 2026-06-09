import React, { useState, useEffect, useMemo } from 'react';
import { API_URL } from '../constants';
import { Search, Filter, RefreshCw, FileText, Calendar, MoreVertical, XCircle, CheckCircle2, RotateCcw } from 'lucide-react';

const TransactionsPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ search: '', startDate: '', endDate: '', status: '' });
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchData = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch(`${API_URL}/api/transactions`);
      if (res.ok) setTransactions(await res.json());
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const d = new Date(t.createdAt);
      if (filter.startDate && d < new Date(`${filter.startDate}T00:00:00`)) return false;
      if (filter.endDate) {
        const end = new Date(`${filter.endDate}T23:59:59`);
        if (d > end) return false;
      }
      if (filter.status && t.status !== filter.status) return false;
      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        const orderMatch = (t.orderNo || `TRX-${t.id_transaction}`).toLowerCase().includes(searchLower);
        const nameMatch = (t.customerName || '').toLowerCase().includes(searchLower);
        if (!orderMatch && !nameMatch) return false;
      }
      return true;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [transactions, filter]);

  const statusConfig = (status: string) => {
    const map: Record<string, { bg: string, text: string, icon: React.ReactNode }> = {
      completed: { bg: 'bg-emerald-50', text: 'text-emerald-700', icon: <CheckCircle2 size={12}/> },
      pending: { bg: 'bg-amber-50', text: 'text-amber-700', icon: <RefreshCw size={12} className="animate-spin-slow"/> },
      confirmed: { bg: 'bg-blue-50', text: 'text-blue-700', icon: <CheckCircle2 size={12}/> },
      cancelled: { bg: 'bg-red-50', text: 'text-red-700', icon: <XCircle size={12}/> }
    };
    return map[status] || { bg: 'bg-gray-50', text: 'text-gray-700', icon: null };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500 font-medium">Memuat riwayat transaksi...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <div className="bg-white/80 backdrop-blur-xl p-4 rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 flex flex-col lg:flex-row items-center gap-4">
        
        {/* Search */}
        <div className="relative w-full lg:w-1/3">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search size={18} className="text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Cari No. Order / Pelanggan..."
            value={filter.search}
            onChange={e => setFilter({ ...filter, search: e.target.value })}
            className="bg-gray-50 border-none text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-emerald-500/20 focus:bg-white block w-full pl-11 p-3 transition-all"
          />
        </div>

        <div className="hidden lg:block w-px h-8 bg-gray-200"></div>

        {/* Date Filter */}
        <div className="flex items-center gap-2 w-full lg:w-auto">
          <Calendar size={18} className="text-gray-400 hidden sm:block" />
          <input 
            type="date" 
            value={filter.startDate} 
            onChange={e => setFilter({ ...filter, startDate: e.target.value })} 
            className="bg-gray-50 border-none text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 w-full lg:w-auto p-2.5 transition-all"
          />
          <span className="text-gray-400 font-medium">—</span>
          <input 
            type="date" 
            value={filter.endDate} 
            onChange={e => setFilter({ ...filter, endDate: e.target.value })} 
            className="bg-gray-50 border-none text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 w-full lg:w-auto p-2.5 transition-all"
          />
        </div>

        {/* Status Filter */}
        <div className="w-full lg:w-auto flex-grow flex justify-end gap-3">
          <select 
            value={filter.status} 
            onChange={e => setFilter({ ...filter, status: e.target.value })} 
            className="bg-gray-50 border-none text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 p-2.5 transition-all outline-none"
          >
            <option value="">Semua Status</option>
            <option value="completed">Selesai</option>
            <option value="pending">Menunggu</option>
            <option value="confirmed">Dikonfirmasi</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
          
          <button 
            onClick={fetchData}
            className={`p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 transition-all ${isRefreshing ? 'animate-spin' : ''}`}
            title="Muat Ulang"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-600">
            <thead className="text-[11px] text-gray-500 uppercase bg-gray-50/80 tracking-wider">
              <tr>
                <th className="px-6 py-5 font-bold rounded-tl-3xl">ID Transaksi</th>
                <th className="px-6 py-5 font-bold">Waktu</th>
                <th className="px-6 py-5 font-bold">Detail Pesanan</th>
                <th className="px-6 py-5 font-bold">Total</th>
                <th className="px-6 py-5 font-bold">Status</th>
                <th className="px-6 py-5 font-bold text-center rounded-tr-3xl">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredTransactions.map(t => {
                const conf = statusConfig(t.status);
                return (
                  <tr key={t.id_transaction} className="bg-white hover:bg-emerald-50/30 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="font-black text-gray-900 text-[15px]">{t.orderNo || `TRX-${t.id_transaction}`}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{(!t.cashierName || t.cashierName === '-') ? 'Owner' : t.cashierName}</span>
                        {t.customerName && (
                          <>
                            <span className="w-1 h-1 rounded-full bg-gray-300"></span>
                            <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">{t.customerName}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[13px] font-medium text-gray-600">
                      {new Date(t.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="px-6 py-4">
                      <ul className="space-y-1">
                        {(t.items || []).slice(0,2).map((item: any, idx: number) => (
                          <li key={idx} className="text-xs text-gray-700">
                            <span className="font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded mr-1.5">{item.quantity}x</span> {item.menuName}
                          </li>
                        ))}
                        {(t.items || []).length > 2 && (
                          <li className="text-xs text-gray-400 font-medium italic mt-1">
                            + {(t.items || []).length - 2} item lainnya...
                          </li>
                        )}
                      </ul>
                      <div className="flex gap-2 mt-2">
                        {t.orderType && (
                          <span className="text-[9px] uppercase font-bold tracking-widest text-purple-600 bg-purple-50 px-2 py-0.5 rounded">
                            {t.orderType}
                          </span>
                        )}
                        {t.paymentType && (
                          <span className="text-[9px] uppercase font-bold tracking-widest text-orange-600 bg-orange-50 px-2 py-0.5 rounded">
                            {t.paymentType}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-black text-gray-900 text-[15px]">Rp {(t.totalAmount || 0).toLocaleString('id-ID')}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg capitalize ${conf.bg} ${conf.text}`}>
                        {conf.icon}
                        {t.status || '-'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all" title="Lihat Struk">
                          <FileText size={18} />
                        </button>
                        {t.status === 'completed' && (
                          <button className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all" title="Refund/Batalkan">
                            <RotateCcw size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredTransactions.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-gray-500">
                    <div className="flex flex-col items-center">
                      <FileText size={48} className="text-gray-200 mb-3" />
                      <p className="font-medium text-gray-600">Tidak ada transaksi ditemukan.</p>
                      <p className="text-sm">Ubah rentang tanggal atau kata kunci pencarian.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TransactionsPage;