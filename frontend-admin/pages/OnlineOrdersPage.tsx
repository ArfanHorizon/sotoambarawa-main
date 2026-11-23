import React, { useState, useEffect, useMemo } from 'react';
import { API_URL } from '../constants';
import { Search, RefreshCw, ShoppingBag, CheckCircle2, XCircle, Clock, Check } from 'lucide-react';

const OnlineOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const fetchOrders = async () => {
    setIsRefreshing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/online-orders/pending`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setOrders(await res.json());
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    // Refresh otomatis setiap 15 detik untuk memantau pesanan baru
    const interval = setInterval(fetchOrders, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleUpdateStatus = async (id: number, status: string, paymentType?: string) => {
    const labelMap: Record<string, string> = {
      confirmed: `DIMASAK (Pembayaran ${paymentType || 'Tunai'} diterima)`,
      completed: 'SIAP SAJI / SELESAI',
      cancelled: 'DIBATALKAN'
    };
    if (!window.confirm(`Yakin ingin mengubah status pesanan menjadi ${labelMap[status] || status.toUpperCase()}?`)) return;
    try {
      const token = localStorage.getItem('token');
      const body: any = { status };
      if (paymentType) body.paymentType = paymentType;
      
      const res = await fetch(`${API_URL}/api/transactions/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        fetchOrders();
      } else {
        alert('Gagal mengupdate pesanan');
      }
    } catch (e) {
      alert('Terjadi kesalahan jaringan');
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      if (!search) return true;
      const term = search.toLowerCase();
      return (o.orderNo || '').toLowerCase().includes(term) || (o.customerName || '').toLowerCase().includes(term);
    });
  }, [orders, search]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500 font-medium">Memuat pesanan online...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="bg-white/80 backdrop-blur-xl p-4 rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 flex items-center justify-between gap-4">
        <div className="relative w-full lg:w-1/3">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search size={18} className="text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Cari No. Order / Pelanggan..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="bg-gray-50 border-none text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-emerald-500/20 focus:bg-white block w-full pl-11 p-3 transition-all"
          />
        </div>
        <button 
          onClick={fetchOrders}
          className={`flex items-center gap-2 p-3 bg-emerald-50 text-emerald-600 rounded-2xl hover:bg-emerald-100 font-bold text-sm transition-all ${isRefreshing ? 'opacity-70' : ''}`}
        >
          <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
          <span className="hidden sm:inline">Refresh Data</span>
        </button>
      </div>

      {/* Orders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredOrders.length === 0 ? (
          <div className="col-span-full py-20 text-center text-gray-400">
            <ShoppingBag size={48} className="mx-auto mb-4 opacity-50" />
            <p className="text-lg font-bold text-gray-500">Belum ada pesanan online baru</p>
            <p className="text-sm">Pesanan pelanggan akan muncul di sini secara real-time.</p>
          </div>
        ) : (
          filteredOrders.map(order => (
            <div key={order.id_transaction} className="bg-white rounded-3xl shadow-sm border border-emerald-100 overflow-hidden flex flex-col">
              <div className="bg-emerald-50 p-5 border-b border-emerald-100/50">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black tracking-widest uppercase shadow-sm ${
                      order.status === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}>
                      {order.status === 'pending' ? <Clock size={12}/> : <Check size={12}/>}
                      {order.status === 'pending' ? 'MENUNGGU PEMBAYARAN' : 'DIMASAK'}
                    </span>
                  </div>
                  <span className="text-xl font-black text-emerald-900">#{order.queueNo || '-'}</span>
                </div>
                <h3 className="text-lg font-black text-gray-900">{order.orderNo}</h3>
                <p className="text-sm font-bold text-gray-600 mt-1">{order.customerName}</p>
                <p className="text-xs text-gray-500 mt-1">{new Date(order.createdAt).toLocaleString('id-ID')}</p>
              </div>
              
              <div className="p-5 flex-1">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-purple-600 bg-purple-50 px-2.5 py-1 rounded-full">
                    {order.orderType || 'Contactless'}
                  </span>
                  {order.notes && (
                    <span className="text-[10px] text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full italic truncate">
                      "{order.notes}"
                    </span>
                  )}
                </div>

                <div className="space-y-2 border-l-2 border-emerald-100 pl-3">
                  {(order.items || []).map((item: any, idx: number) => (
                    <div key={idx} className="space-y-0.5">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-700">
                          <b className="text-emerald-600">{item.quantity}x</b> {item.menuName}
                        </span>
                        <span className="font-bold text-gray-900">Rp {(item.price * item.quantity).toLocaleString('id-ID')}</span>
                      </div>
                      {item.notes && (
                        <p className="text-[11px] text-amber-700 italic pl-4">↳ {item.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="p-5 border-t border-dashed border-gray-200 bg-gray-50/50">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-sm font-bold text-gray-500">TOTAL</span>
                  <span className="text-xl font-black text-emerald-600">Rp {(order.totalAmount || 0).toLocaleString('id-ID')}</span>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  {order.status === 'pending' ? (
                    <>
                      <button onClick={() => handleUpdateStatus(order.id_transaction, 'confirmed', 'CASH')} className="py-2.5 rounded-xl bg-emerald-500 text-white font-bold text-xs hover:bg-emerald-600 shadow-md shadow-emerald-500/20 transition-all">
                        Bayar Tunai & Masak
                      </button>
                      <button onClick={() => handleUpdateStatus(order.id_transaction, 'confirmed', 'QRIS')} className="py-2.5 rounded-xl bg-[#001D3D] text-white font-bold text-xs hover:bg-blue-900 shadow-md transition-all">
                        Bayar QRIS & Masak
                      </button>
                      <button onClick={() => handleUpdateStatus(order.id_transaction, 'cancelled')} className="col-span-full py-2 rounded-xl border-2 border-red-100 text-red-600 font-bold text-xs hover:bg-red-50 transition-all">
                        Tolak / Batalkan
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => handleUpdateStatus(order.id_transaction, 'completed')} className="py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 shadow-md transition-all col-span-full">
                        Tandai Siap Saji / Selesai
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default OnlineOrdersPage;
