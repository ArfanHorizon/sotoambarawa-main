import React, { useState, useEffect, useMemo } from 'react';
import { API_URL } from '../constants';

const TransactionsPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ startDate: '', endDate: '', status: '' });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`${API_URL}/api/transactions`);
        if (res.ok) setTransactions(await res.json());
      } catch (err) {
        console.error('Fetch error', err);
      } finally {
        setLoading(false);
      }
    };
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
      return true;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [transactions, filter]);

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      completed: 'bg-green-100 text-green-800',
      pending: 'bg-yellow-100 text-yellow-800',
      confirmed: 'bg-blue-100 text-blue-800',
      cancelled: 'bg-red-100 text-red-800'
    };
    return map[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><p className="text-gray-400 text-sm">Memuat transaksi...</p></div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex flex-wrap items-center gap-4">
        <div className="flex-grow">
          <label className="text-sm font-medium text-gray-700">Filter Tanggal</label>
          <div className="flex items-center space-x-2 mt-1">
            <input type="date" value={filter.startDate} onChange={e => setFilter({ ...filter, startDate: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5"/>
            <span className="text-gray-500">—</span>
            <input type="date" value={filter.endDate} onChange={e => setFilter({ ...filter, endDate: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5"/>
          </div>
        </div>
        <div>
          <label className="text-sm font-medium text-gray-700">Status</label>
          <select value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })} className="mt-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5">
            <option value="">Semua</option>
            <option value="completed">Selesai</option>
            <option value="pending">Menunggu</option>
            <option value="confirmed">Dikonfirmasi</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm text-left text-gray-600">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50">
            <tr>
              <th className="px-6 py-4 font-semibold">No. Order</th>
              <th className="px-6 py-4 font-semibold">Tanggal</th>
              <th className="px-6 py-4 font-semibold">Kasir</th>
              <th className="px-6 py-4 font-semibold">Detail Pesanan</th>
              <th className="px-6 py-4 font-semibold">Total</th>
              <th className="px-6 py-4 font-semibold">Tipe</th>
              <th className="px-6 py-4 font-semibold">Pembayaran</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold">Antrian</th>
            </tr>
          </thead>
          <tbody>
            {filteredTransactions.map(t => (
              <tr key={t.id_transaction} className="bg-white border-b hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="font-bold text-gray-800">{t.orderNo || `TRX-${t.id_transaction}`}</div>
                  {t.customerName && <div className="text-[10px] text-blue-600 font-bold uppercase tracking-tight">Pelanggan: {t.customerName}</div>}
                </td>
                <td className="px-6 py-4">{new Date(t.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                <td className="px-6 py-4">{(!t.cashierName || t.cashierName === '-') ? 'Owner' : t.cashierName}</td>
                <td className="px-6 py-4">
                  <ul className="space-y-1">
                    {(t.items || []).map((item: any, idx: number) => (
                      <li key={idx} className="text-xs">
                        <span className="font-semibold">{item.quantity}x</span> {item.menuName}
                      </li>
                    ))}
                  </ul>
                  {t.notes && <p className="text-xs text-gray-400 mt-1 italic">Catatan: {t.notes}</p>}
                </td>
                <td className="px-6 py-4 font-semibold text-gray-900">Rp {(t.totalAmount || 0).toLocaleString('id-ID')}</td>
                <td className="px-6 py-4">
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
                    t.orderType?.includes('tempat') || t.orderType === 'dine-in' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
                  }`}>
                    {t.orderType || '-'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
                    t.paymentType === 'cash' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {t.paymentType || '-'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full capitalize ${statusBadge(t.status)}`}>
                    {t.status || '-'}
                  </span>
                </td>
                <td className="px-6 py-4 font-bold text-center">{t.queueNo ? `#${t.queueNo}` : '-'}</td>
              </tr>
            ))}
            {filteredTransactions.length === 0 && (
              <tr><td colSpan={9} className="text-center py-10 text-gray-500">Tidak ada transaksi.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TransactionsPage;