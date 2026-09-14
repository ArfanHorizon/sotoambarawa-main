import React, { useState, useEffect, useMemo } from 'react';
import { fetchWithAuth } from '../api';
import Card from '../components/Card';
import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import { Receipt, TrendingUp, Wallet, ArrowUpRight, ArrowDownRight, Package, Calendar, RotateCcw } from 'lucide-react';

const DashboardPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tRes, eRes] = await Promise.all([
          fetchWithAuth('/api/transactions'),
          fetchWithAuth('/api/expenses')
        ]);
        if (tRes.ok) setTransactions(await tRes.json());
        if (eRes.ok) setExpenses(await eRes.json());
      } catch (err) {
        console.error('Failed to fetch dashboard data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Filter: today, this week, this month
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('month');

  const now = new Date();
  const { filteredTransactions, filteredExpenses } = useMemo(() => {
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let start: Date;
    if (period === 'today') start = todayStart;
    else if (period === 'week') start = weekStart;
    else start = monthStart;

    const ft = transactions.filter(t => new Date(t.createdAt) >= start);
    const fe = expenses.filter(e => new Date(e.date) >= start);
    return { filteredTransactions: ft, filteredExpenses: fe };
  }, [transactions, expenses, period]);

  // Hanya hitung transaksi yang valid / sukses (bukan refund atau dibatalkan)
  const validTransactions = useMemo(() => {
    return filteredTransactions.filter(t => t.status !== 'refund' && t.status !== 'cancelled');
  }, [filteredTransactions]);

  const refundTransactions = useMemo(() => {
    return filteredTransactions.filter(t => t.status === 'refund');
  }, [filteredTransactions]);

  const totalTransactions = validTransactions.length;
  const grossSales = validTransactions.reduce((sum, t) => sum + (t.totalAmount || 0), 0);
  const totalRefundAmount = refundTransactions.reduce((sum, t) => sum + (t.totalAmount || 0), 0);
  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const netProfit = grossSales - totalExpenses;

  // Chart data - hanya menghitung transaksi valid yang menghasilkan pendapatan
  const chartData = useMemo(() => {
    if (period === 'today') {
      const hours = Array.from({ length: 24 }, (_, i) => ({ name: `${String(i).padStart(2, '0')}:00`, total: 0 }));
      validTransactions.forEach(t => {
        const h = new Date(t.createdAt).getHours();
        hours[h].total += t.totalAmount || 0;
      });
      return hours;
    } else if (period === 'week') {
      const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(d => ({ name: d, total: 0 }));
      validTransactions.forEach(t => {
        let d = new Date(t.createdAt).getDay(); // 0=Sun
        d = d === 0 ? 6 : d - 1; // Mon=0
        days[d].total += t.totalAmount || 0;
      });
      return days;
    } else {
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const m = Array.from({ length: daysInMonth }, (_, i) => ({ name: `${i + 1}`, total: 0 }));
      validTransactions.forEach(t => {
        const day = new Date(t.createdAt).getDate() - 1;
        if (m[day]) m[day].total += t.totalAmount || 0;
      });
      return m;
    }
  }, [validTransactions, period]);

  // Top products - hanya produk dari transaksi valid (bukan yang di-refund)
  const topProducts = useMemo(() => {
    const map: Record<string, { qty: number; revenue: number }> = {};
    validTransactions.forEach(t => {
      (t.items || []).forEach((item: any) => {
        const name = item.menuName || item.name || 'Unknown';
        if (!map[name]) map[name] = { qty: 0, revenue: 0 };
        map[name].qty += item.quantity;
        map[name].revenue += item.quantity * item.price;
      });
    });
    return Object.entries(map)
      .sort(([, a], [, b]) => b.revenue - a.revenue)
      .slice(0, 5)
      .map(([name, data]) => ({ name, ...data }));
  }, [validTransactions]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500 font-medium">Memuat data analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Period Filter */}
      <div className="bg-white/80 backdrop-blur-xl p-2 rounded-2xl shadow-sm border border-gray-100 flex flex-wrap items-center gap-1.5 w-fit">
        <div className="px-3 text-gray-400">
          <Calendar size={18} />
        </div>
        <div className="w-px h-6 bg-gray-200 mr-1"></div>
        {[
          { key: 'today', label: 'Hari Ini' },
          { key: 'week', label: 'Minggu Ini' },
          { key: 'month', label: 'Bulan Ini' },
        ].map(p => (
          <button
            key={p.key}
            onClick={() => setPeriod(p.key as any)}
            className={`px-5 py-2.5 text-sm font-semibold rounded-xl transition-all duration-300 ${
              period === p.key
                ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Summary Cards */}
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Total Transaksi" icon={<Receipt size={20} />} tooltip="Jumlah pesanan yang berhasil dibayar (tidak termasuk refund)">
          <div className="flex items-end gap-3">
            <p className="text-4xl font-black text-gray-800 tracking-tight">{totalTransactions}</p>
            {refundTransactions.length > 0 ? (
              <span className="text-xs font-bold text-rose-600 mb-1 flex items-center bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-100" title="Transaksi yang di-refund">
                <RotateCcw size={12} className="mr-1"/> {refundTransactions.length} Refund
              </span>
            ) : (
              <span className="text-sm font-medium text-emerald-500 mb-1 flex items-center bg-emerald-50 px-2 py-0.5 rounded-lg"><TrendingUp size={14} className="mr-1"/> +0%</span>
            )}
          </div>
        </Card>
        
        <Card title="Penjualan Kotor" icon={<TrendingUp size={20} />} tooltip="Total pendapatan sebelum dikurangi pengeluaran (tanpa refund)">
          <div>
            <p className="text-3xl font-black text-gray-800 tracking-tight mt-1">Rp {grossSales.toLocaleString('id-ID')}</p>
            {totalRefundAmount > 0 && (
              <p className="text-[11px] font-semibold text-rose-500 mt-1">
                (Rp {totalRefundAmount.toLocaleString('id-ID')} telah di-refund)
              </p>
            )}
          </div>
        </Card>
        
        <Card title="Pengeluaran" icon={<Wallet size={20} />} tooltip="Total biaya operasional yang tercatat">
          <p className="text-3xl font-black text-gray-800 tracking-tight mt-1">Rp {totalExpenses.toLocaleString('id-ID')}</p>
        </Card>
        
        <Card title="Laba Bersih" icon={<Wallet size={20} />} tooltip="Penjualan Kotor (tanpa refund) dikurangi Pengeluaran">
          <div className="flex items-center gap-3 mt-1">
            <p className={`text-3xl font-black tracking-tight ${netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              Rp {netProfit.toLocaleString('id-ID')}
            </p>
            <div className={`p-1.5 rounded-full ${netProfit >= 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
              {netProfit >= 0 ? <ArrowUpRight size={20} /> : <ArrowDownRight size={20} />}
            </div>
          </div>
        </Card>
      </div>

      {/* Charts and Top Products */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <Card title="Statistik Penjualan" icon={<TrendingUp size={20} />}>
            <div className="h-[350px] mt-4 -ml-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 12 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} tickFormatter={(v: number) => `Rp${(v/1000)}k`} axisLine={false} tickLine={false} dx={-10} />
                  <Tooltip 
                    formatter={(v: number) => [`Rp ${v.toLocaleString('id-ID')}`, 'Total Penjualan']}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', padding: '12px 16px', fontWeight: 'bold' }}
                    itemStyle={{ color: '#10b981' }}
                  />
                  <Legend wrapperStyle={{ fontSize: "14px", paddingTop: '20px' }}/>
                  <Area type="monotone" dataKey="total" name="Total Penjualan" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorTotal)" activeDot={{ r: 6, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
        <div className="xl:col-span-1 flex flex-col">
          <Card title="5 Produk Terlaris" icon={<Package size={20} />} className="flex-1">
            {topProducts.length > 0 ? (
              <ul className="space-y-3 mt-4">
                {topProducts.map((p, i) => (
                  <li key={i} className="flex items-center justify-between group hover:bg-gray-50/80 p-3 rounded-2xl transition-colors border border-transparent hover:border-gray-100">
                    <div className="flex items-center min-w-0 gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 shadow-inner ${
                        i === 0 ? 'bg-gradient-to-br from-yellow-100 to-amber-100 text-amber-600' :
                        i === 1 ? 'bg-gradient-to-br from-gray-100 to-slate-200 text-slate-500' :
                        i === 2 ? 'bg-gradient-to-br from-orange-50 to-orange-100 text-orange-600' :
                        'bg-emerald-50 text-emerald-600'
                      }`}>
                        #{i + 1}
                      </div>
                      <p className="font-bold text-gray-800 text-[15px] truncate">{p.name}</p>
                    </div>
                    <div className="text-right shrink-0 ml-4">
                      <p className="font-black text-gray-900 text-[15px]">Rp {p.revenue.toLocaleString('id-ID')}</p>
                      <p className="text-[12px] font-semibold text-gray-500">{p.qty} porsi</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center h-full min-h-[250px] text-gray-400">
                <Package size={48} className="text-gray-200 mb-3" />
                <p className="text-sm font-medium">Belum ada data penjualan</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;