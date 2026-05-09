import React, { useState, useEffect, useMemo } from 'react';
import { fetchWithAuth } from '../api';
import Card from '../components/Card';
import { ResponsiveContainer, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Line } from 'recharts';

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

  const totalTransactions = filteredTransactions.length;
  const grossSales = filteredTransactions.reduce((sum, t) => sum + (t.totalAmount || 0), 0);
  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const netProfit = grossSales - totalExpenses;

  // Chart data
  const chartData = useMemo(() => {
    if (period === 'today') {
      const hours = Array.from({ length: 24 }, (_, i) => ({ name: `${String(i).padStart(2, '0')}:00`, total: 0 }));
      filteredTransactions.forEach(t => {
        const h = new Date(t.createdAt).getHours();
        hours[h].total += t.totalAmount || 0;
      });
      return hours;
    } else if (period === 'week') {
      const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(d => ({ name: d, total: 0 }));
      filteredTransactions.forEach(t => {
        let d = new Date(t.createdAt).getDay(); // 0=Sun
        d = d === 0 ? 6 : d - 1; // Mon=0
        days[d].total += t.totalAmount || 0;
      });
      return days;
    } else {
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const m = Array.from({ length: daysInMonth }, (_, i) => ({ name: `${i + 1}`, total: 0 }));
      filteredTransactions.forEach(t => {
        const day = new Date(t.createdAt).getDate() - 1;
        if (m[day]) m[day].total += t.totalAmount || 0;
      });
      return m;
    }
  }, [filteredTransactions, period]);

  // Top products
  const topProducts = useMemo(() => {
    const map: Record<string, { qty: number; revenue: number }> = {};
    filteredTransactions.forEach(t => {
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
  }, [filteredTransactions]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400 text-sm font-medium">Memuat data...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Period Filter */}
      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex flex-wrap items-center gap-3">
        {[
          { key: 'today', label: 'Hari Ini' },
          { key: 'week', label: 'Minggu Ini' },
          { key: 'month', label: 'Bulan Ini' },
        ].map(p => (
          <button
            key={p.key}
            onClick={() => setPeriod(p.key as any)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
              period === p.key
                ? 'bg-green-600 text-white shadow'
                : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Summary Cards */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Jumlah Transaksi">
          <p className="text-3xl font-bold text-gray-800">{totalTransactions}</p>
        </Card>
        <Card title="Penjualan Kotor">
          <p className="text-3xl font-bold text-gray-800">Rp {grossSales.toLocaleString('id-ID')}</p>
        </Card>
        <Card title="Pengeluaran">
          <p className="text-3xl font-bold text-gray-800">Rp {totalExpenses.toLocaleString('id-ID')}</p>
        </Card>
        <Card title="Laba Bersih">
          <p className={`text-3xl font-bold ${netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            Rp {netProfit.toLocaleString('id-ID')}
          </p>
        </Card>
      </div>

      {/* Charts and Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card title="Statistik Penjualan">
            <div className="h-80 -ml-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#6b7280', fontSize: 12 }} tickFormatter={(v: number) => `Rp${(v/1000)}k`}/>
                  <Tooltip formatter={(v: number) => [`Rp ${v.toLocaleString('id-ID')}`, 'Total']}/>
                  <Legend wrapperStyle={{ fontSize: "14px" }}/>
                  <Line type="monotone" dataKey="total" stroke="#16a34a" strokeWidth={2} activeDot={{ r: 8 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
        <div className="lg:col-span-1">
          <Card title="5 Produk Terlaris">
            {topProducts.length > 0 ? (
              <ul className="space-y-3 mt-2">
                {topProducts.map((p, i) => (
                  <li key={i} className="flex items-center justify-between hover:bg-gray-50 p-2 rounded-lg">
                    <div className="flex items-center min-w-0">
                      <div className="w-7 h-7 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs font-black mr-3 shrink-0">
                        {i + 1}
                      </div>
                      <p className="font-medium text-gray-800 text-sm truncate">{p.name}</p>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="font-bold text-gray-800 text-sm">Rp {p.revenue.toLocaleString('id-ID')}</p>
                      <p className="text-xs text-gray-500">{p.qty} terjual</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-center text-gray-400 py-8 text-sm">Belum ada data</div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;