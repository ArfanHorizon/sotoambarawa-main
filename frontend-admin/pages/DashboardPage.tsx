import React, { useState, useEffect, useMemo } from 'react';
import { fetchWithAuth } from '../api';
import Card from '../components/Card';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import {
  Receipt, TrendingUp, Wallet, ArrowUpRight, ArrowDownRight, Package,
  Calendar, RotateCcw, AlertTriangle, CheckCircle2, Coins, Layers, ClipboardList, Printer
} from 'lucide-react';

const formatDateInput = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const DashboardPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [menus, setMenus] = useState<any[]>([]);
  const [insights, setInsights] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'custom'>('month');
  const [chartTab, setChartTab] = useState<'revenue' | 'cashflow' | 'volume' | 'channels'>('revenue');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return formatDateInput(d);
  });
  const [customEnd, setCustomEnd] = useState(() => formatDateInput(new Date()));

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tRes, eRes, mRes, iRes] = await Promise.all([
          fetchWithAuth('/api/transactions'),
          fetchWithAuth('/api/expenses'),
          fetchWithAuth('/api/menus'),
          fetchWithAuth('/api/analytics/insights?days=7')
        ]);
        if (tRes.ok) setTransactions(await tRes.json());
        if (eRes.ok) setExpenses(await eRes.json());
        if (mRes.ok) setMenus(await mRes.json());
        if (iRes.ok) setInsights(await iRes.json());
      } catch (err) {
        console.error('Failed to fetch dashboard data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Lookup costPrice fallback dari daftar menu (untuk transaksi lama sebelum snapshot HPP)
  const { menuCostById, menuCostByName } = useMemo(() => {
    const byId = new Map<number, number>();
    const byName = new Map<string, number>();
    menus.forEach(m => {
      const cp = Number(m.costPrice || 0);
      byId.set(m.id_menu, cp);
      byName.set(String(m.name || '').trim().toLowerCase(), cp);
    });
    return { menuCostById: byId, menuCostByName: byName };
  }, [menus]);

  const getItemUnitCost = (item: any): number => {
    if (Number(item.costPrice || 0) > 0) return Number(item.costPrice);
    if (item.id_menu && menuCostById.has(item.id_menu)) return menuCostById.get(item.id_menu) || 0;
    const rawName = String(item.menuName || item.name || '').trim().toLowerCase();
    if (menuCostByName.has(rawName)) return menuCostByName.get(rawName) || 0;
    if (rawName.includes('(')) {
      const base = rawName.split('(')[0].trim();
      if (menuCostByName.has(base)) return menuCostByName.get(base) || 0;
    }
    return 0;
  };

  const { filteredTransactions, filteredExpenses, dateRangeStart, dateRangeEnd } = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    let start: Date;
    let end: Date = todayEnd;

    if (period === 'today') {
      start = todayStart;
    } else if (period === 'week') {
      start = new Date(todayStart);
      start.setDate(start.getDate() - 6);
    } else if (period === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    } else {
      start = customStart ? new Date(`${customStart}T00:00:00`) : new Date(now.getFullYear(), now.getMonth(), 1);
      end = customEnd ? new Date(`${customEnd}T23:59:59.999`) : todayEnd;
    }

    const ft = transactions.filter(t => {
      const d = new Date(t.createdAt);
      return d >= start && d <= end;
    });
    const fe = expenses.filter(e => {
      const d = new Date(e.date);
      return d >= start && d <= end;
    });
    return { filteredTransactions: ft, filteredExpenses: fe, dateRangeStart: start, dateRangeEnd: end };
  }, [transactions, expenses, period, customStart, customEnd]);

  // Hanya hitung transaksi yang sudah dibayar / valid (bukan refund, cancelled, open bill, atau pending belum bayar)
  const validTransactions = useMemo(() => {
    return filteredTransactions.filter(
      t => !['refund', 'cancelled', 'open', 'pending'].includes(t.status)
    );
  }, [filteredTransactions]);

  const refundTransactions = useMemo(() => {
    return filteredTransactions.filter(t => t.status === 'refund');
  }, [filteredTransactions]);

  const totalTransactions = validTransactions.length;
  const grossSales = validTransactions.reduce((sum, t) => sum + (t.totalAmount || 0), 0);
  const totalCogs = useMemo(() => {
    return validTransactions.reduce((sum, t) => {
      return sum + (t.items || []).reduce((itemSum: number, item: any) => {
        return itemSum + getItemUnitCost(item) * (item.quantity || 0);
      }, 0);
    }, 0);
  }, [validTransactions, menuCostById, menuCostByName]);

  const grossProfit = grossSales - totalCogs;
  const grossMarginPct = grossSales > 0 ? ((grossProfit / grossSales) * 100).toFixed(1) : '0.0';
  const totalRefundAmount = refundTransactions.reduce((sum, t) => sum + (t.totalAmount || 0), 0);
  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const netProfit = grossProfit - totalExpenses;

  // Chart data multi-dimensi: Omzet, HPP, Laba Kotor, Pengeluaran, Laba Bersih, Transaksi & Porsi
  const chartData = useMemo(() => {
    const calcTrxCogs = (t: any) =>
      (t.items || []).reduce((s: number, it: any) => s + getItemUnitCost(it) * (it.quantity || 0), 0);
    const calcTrxPortions = (t: any) =>
      (t.items || []).reduce((s: number, it: any) => s + (it.quantity || 0), 0);

    type Bucket = {
      name: string;
      total: number;
      hpp: number;
      labaKotor: number;
      pengeluaran: number;
      labaBersih: number;
      transaksi: number;
      porsi: number;
    };

    const makeBucket = (name: string): Bucket => ({
      name,
      total: 0,
      hpp: 0,
      labaKotor: 0,
      pengeluaran: 0,
      labaBersih: 0,
      transaksi: 0,
      porsi: 0
    });

    const finalize = (list: Bucket[]) =>
      list.map(b => ({
        ...b,
        labaKotor: b.total - b.hpp,
        labaBersih: b.total - b.hpp - b.pengeluaran
      }));

    if (period === 'today') {
      const hours = Array.from({ length: 24 }, (_, i) =>
        makeBucket(`${String(i).padStart(2, '0')}:00`)
      );
      validTransactions.forEach(t => {
        const h = new Date(t.createdAt).getHours();
        const cogs = calcTrxCogs(t);
        hours[h].total += t.totalAmount || 0;
        hours[h].hpp += cogs;
        hours[h].transaksi += 1;
        hours[h].porsi += calcTrxPortions(t);
      });
      filteredExpenses.forEach(e => {
        const h = new Date(e.date).getHours();
        if (hours[h]) hours[h].pengeluaran += e.amount || 0;
      });
      return finalize(hours);
    } else if (period === 'week') {
      const buckets: Record<string, Bucket> = {};
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = formatDateInput(d);
        const label = d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' });
        buckets[key] = makeBucket(label);
      }
      validTransactions.forEach(t => {
        const key = formatDateInput(new Date(t.createdAt));
        if (buckets[key]) {
          buckets[key].total += t.totalAmount || 0;
          buckets[key].hpp += calcTrxCogs(t);
          buckets[key].transaksi += 1;
          buckets[key].porsi += calcTrxPortions(t);
        }
      });
      filteredExpenses.forEach(e => {
        const key = formatDateInput(new Date(e.date));
        if (buckets[key]) buckets[key].pengeluaran += e.amount || 0;
      });
      return finalize(Object.values(buckets));
    } else if (period === 'month') {
      const now = new Date();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const m = Array.from({ length: daysInMonth }, (_, i) => makeBucket(`${i + 1}`));
      validTransactions.forEach(t => {
        const day = new Date(t.createdAt).getDate() - 1;
        if (m[day]) {
          m[day].total += t.totalAmount || 0;
          m[day].hpp += calcTrxCogs(t);
          m[day].transaksi += 1;
          m[day].porsi += calcTrxPortions(t);
        }
      });
      filteredExpenses.forEach(e => {
        const day = new Date(e.date).getDate() - 1;
        if (m[day]) m[day].pengeluaran += e.amount || 0;
      });
      return finalize(m);
    } else {
      const buckets: Record<string, Bucket> = {};
      const cur = new Date(dateRangeStart);
      let safety = 0;
      while (cur <= dateRangeEnd && safety < 90) {
        const key = formatDateInput(cur);
        buckets[key] = makeBucket(
          cur.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
        );
        cur.setDate(cur.getDate() + 1);
        safety++;
      }
      validTransactions.forEach(t => {
        const key = formatDateInput(new Date(t.createdAt));
        if (buckets[key]) {
          buckets[key].total += t.totalAmount || 0;
          buckets[key].hpp += calcTrxCogs(t);
          buckets[key].transaksi += 1;
          buckets[key].porsi += calcTrxPortions(t);
        }
      });
      filteredExpenses.forEach(e => {
        const key = formatDateInput(new Date(e.date));
        if (buckets[key]) buckets[key].pengeluaran += e.amount || 0;
      });
      return finalize(Object.values(buckets));
    }
  }, [validTransactions, filteredExpenses, period, dateRangeStart, dateRangeEnd, menuCostById, menuCostByName]);

  // Komposisi Metode Pembayaran & Tipe Pesanan untuk analisis bisnis
  const channelBreakdown = useMemo(() => {
    let cashCount = 0, cashAmount = 0;
    let nonCashCount = 0, nonCashAmount = 0;
    let dineInCount = 0, dineInAmount = 0;
    let takeawayCount = 0, takeawayAmount = 0;

    validTransactions.forEach(t => {
      const amt = t.totalAmount || 0;
      const pay = String(t.paymentType || '').toUpperCase();
      if (pay === 'CASH' || pay === 'TUNAI') {
        cashCount += 1;
        cashAmount += amt;
      } else {
        nonCashCount += 1;
        nonCashAmount += amt;
      }

      const oType = String(t.orderType || '').toLowerCase();
      if (oType.includes('pulang') || oType.includes('take')) {
        takeawayCount += 1;
        takeawayAmount += amt;
      } else {
        dineInCount += 1;
        dineInAmount += amt;
      }
    });

    return {
      paymentData: [
        { name: 'Tunai (Cash)', transaksi: cashCount, total: cashAmount },
        { name: 'Non-Tunai (QRIS/Lainnya)', transaksi: nonCashCount, total: nonCashAmount }
      ],
      orderTypeData: [
        { name: 'Makan di Tempat (Dine-In)', transaksi: dineInCount, total: dineInAmount },
        { name: 'Bawa Pulang (Take Away)', transaksi: takeawayCount, total: takeawayAmount }
      ]
    };
  }, [validTransactions]);

  // Top products dalam periode terpilih (dengan Laba Kotor)
  const topProducts = useMemo(() => {
    const map: Record<string, { qty: number; revenue: number; grossProfit: number }> = {};
    validTransactions.forEach(t => {
      (t.items || []).forEach((item: any) => {
        const name = item.menuName || item.name || 'Unknown';
        const rev = (item.quantity || 0) * (item.price || 0);
        const cogs = (item.quantity || 0) * getItemUnitCost(item);
        if (!map[name]) map[name] = { qty: 0, revenue: 0, grossProfit: 0 };
        map[name].qty += item.quantity || 0;
        map[name].revenue += rev;
        map[name].grossProfit += rev - cogs;
      });
    });
    return Object.entries(map)
      .sort(([, a], [, b]) => b.qty - a.qty)
      .slice(0, 5)
      .map(([name, data]) => ({ name, ...data }));
  }, [validTransactions, menuCostById, menuCostByName]);

  const handlePrintDashboardPDF = () => {
    const win = window.open('', '_blank', 'width=980,height=820');
    if (!win) {
      window.print();
      return;
    }

    const periodLabel =
      period === 'today' ? `Harian (${formatDateInput(dateRangeStart)})` :
      period === 'week' ? `Mingguan — 7 Hari (${formatDateInput(dateRangeStart)} s/d ${formatDateInput(dateRangeEnd)})` :
      period === 'month' ? `Bulanan (${dateRangeStart.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })})` :
      `Rentang Tanggal (${formatDateInput(dateRangeStart)} s/d ${formatDateInput(dateRangeEnd)})`;

    const activeBuckets = chartData.filter(b => b.total > 0 || b.pengeluaran > 0 || b.transaksi > 0);
    const chartRowsHtml = (activeBuckets.length > 0 ? activeBuckets : chartData).map((b, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${b.name}</strong></td>
        <td style="text-align:right;">${b.transaksi} trx</td>
        <td style="text-align:right;">${b.porsi} porsi</td>
        <td style="text-align:right;">Rp ${b.total.toLocaleString('id-ID')}</td>
        <td style="text-align:right;color:#b45309;">Rp ${b.hpp.toLocaleString('id-ID')}</td>
        <td style="text-align:right;color:#1d4ed8;font-weight:700;">Rp ${b.labaKotor.toLocaleString('id-ID')}</td>
        <td style="text-align:right;color:#e11d48;">Rp ${b.pengeluaran.toLocaleString('id-ID')}</td>
        <td style="text-align:right;font-weight:800;color:${b.labaBersih >= 0 ? '#059669' : '#dc2626'};">Rp ${b.labaBersih.toLocaleString('id-ID')}</td>
      </tr>
    `).join('');

    const topProductsHtml = topProducts.map((p, i) => `
      <tr>
        <td>#${i + 1}</td>
        <td><strong>${p.name}</strong></td>
        <td style="text-align:right;">${p.qty} porsi</td>
        <td style="text-align:right;">Rp ${p.revenue.toLocaleString('id-ID')}</td>
        <td style="text-align:right;color:#1d4ed8;font-weight:700;">Rp ${p.grossProfit.toLocaleString('id-ID')}</td>
      </tr>
    `).join('');

    const restockHtml = (insights?.restockRecommendations || []).slice(0, 8).map((rec: any, i: number) => {
      const est = rec.currentStock <= 0 ? 'Habis' : rec.daysUntilStockout === null ? 'Belum terjual' : rec.daysUntilStockout > 7 ? '> 7 hari' : `~${rec.daysUntilStockout} hari`;
      return `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${rec.name}</strong><br/><span style="font-size:9px;color:#6b7280;">${rec.reason}</span></td>
          <td style="text-align:right;font-weight:700;">${rec.currentStock} porsi</td>
          <td style="text-align:right;">${rec.soldLastPeriod || 0} porsi</td>
          <td style="text-align:right;">${rec.avgDailySales > 0 ? `~${rec.avgDailySales} porsi/hari` : '0 porsi'}</td>
          <td style="text-align:right;">${est}</td>
          <td style="text-align:right;font-weight:700;">${rec.suggestedRestock > 0 ? `+${rec.suggestedRestock} porsi` : 'Cukup'}</td>
          <td>${rec.urgency.toUpperCase()}</td>
        </tr>
      `;
    }).join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Laporan Dashboard & Analitik - Soto Bening Ambarawa</title>
          <style>
            @page { size: A4; margin: 13mm; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #1f2937; margin: 0; }
            .header { border-bottom: 2px solid #001D3D; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
            .title { font-size: 18px; font-weight: 800; color: #001D3D; margin: 0; }
            .subtitle { font-size: 11px; color: #6b7280; margin: 2px 0 0 0; }
            .summary-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
            .box { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 10px; background: #f9fafb; }
            .box-label { font-size: 9px; text-transform: uppercase; color: #6b7280; font-weight: 700; }
            .box-val { font-size: 13px; font-weight: 800; margin-top: 3px; color: #111827; }
            .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
            h4 { font-size: 11.5px; color: #001D3D; margin: 12px 0 6px 0; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
            th, td { border: 1px solid #e5e7eb; padding: 5px 7px; text-align: left; vertical-align: top; }
            th { background: #f3f4f6; font-size: 9.5px; text-transform: uppercase; color: #374151; }
            .sign { margin-top: 24px; display: flex; justify-content: flex-end; }
            .sign-box { text-align: center; width: 200px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">LAPORAN EKSEKUTIF DASHBOARD &amp; ANALITIK POS</h1>
              <p class="subtitle">UMKM Soto Bening Ambarawa • Periode: <strong>${periodLabel}</strong></p>
            </div>
            <div style="text-align:right;font-size:10px;color:#6b7280;">
              Dicetak: ${new Date().toLocaleString('id-ID')}
            </div>
          </div>

          <div class="summary-grid">
            <div class="box">
              <div class="box-label">Penjualan (Omzet)</div>
              <div class="box-val">Rp ${grossSales.toLocaleString('id-ID')}</div>
              <div style="font-size:9px;color:#059669;">${totalTransactions} Transaksi Lunas</div>
            </div>
            <div class="box">
              <div class="box-label">Total Modal (HPP)</div>
              <div class="box-val" style="color:#b45309;">Rp ${totalCogs.toLocaleString('id-ID')}</div>
            </div>
            <div class="box">
              <div class="box-label">Laba Kotor</div>
              <div class="box-val" style="color:#1d4ed8;">Rp ${grossProfit.toLocaleString('id-ID')}</div>
              <div style="font-size:9px;color:#6b7280;">Margin Kotor ${grossMarginPct}%</div>
            </div>
            <div class="box">
              <div class="box-label">Pengeluaran Ops.</div>
              <div class="box-val" style="color:#e11d48;">Rp ${totalExpenses.toLocaleString('id-ID')}</div>
              <div style="font-size:9px;color:#6b7280;">${filteredExpenses.length} catatan</div>
            </div>
            <div class="box">
              <div class="box-label">Laba Bersih</div>
              <div class="box-val" style="color:${netProfit >= 0 ? '#059669' : '#dc2626'};">Rp ${netProfit.toLocaleString('id-ID')}</div>
              <div style="font-size:9px;color:#6b7280;">Laba Kotor − Pengeluaran</div>
            </div>
          </div>

          <div class="two-col">
            <div>
              <h4>A. 5 Produk Terlaris &amp; Kontribusi Laba</h4>
              <table>
                <thead>
                  <tr><th>#</th><th>Menu</th><th style="text-align:right;">Terjual</th><th style="text-align:right;">Omzet</th><th style="text-align:right;">Laba Kotor</th></tr>
                </thead>
                <tbody>
                  ${topProductsHtml || '<tr><td colspan="5" style="text-align:center;">Belum ada data</td></tr>'}
                </tbody>
              </table>
            </div>
            <div>
              <h4>B. Komposisi Metode Bayar &amp; Tipe Pesanan</h4>
              <table>
                <thead>
                  <tr><th>Kategori</th><th style="text-align:right;">Transaksi</th><th style="text-align:right;">Nominal</th></tr>
                </thead>
                <tbody>
                  ${channelBreakdown.paymentData.map(p => `<tr><td>${p.name}</td><td style="text-align:right;">${p.transaksi} trx</td><td style="text-align:right;">Rp ${p.total.toLocaleString('id-ID')}</td></tr>`).join('')}
                  ${channelBreakdown.orderTypeData.map(o => `<tr><td>${o.name}</td><td style="text-align:right;">${o.transaksi} trx</td><td style="text-align:right;">Rp ${o.total.toLocaleString('id-ID')}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <h4>C. Rekapitulasi Keuangan &amp; Volume per Periode Waktu</h4>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Waktu / Tanggal</th>
                <th style="text-align:right;">Transaksi</th>
                <th style="text-align:right;">Porsi</th>
                <th style="text-align:right;">Omzet</th>
                <th style="text-align:right;">Modal (HPP)</th>
                <th style="text-align:right;">Laba Kotor</th>
                <th style="text-align:right;">Pengeluaran</th>
                <th style="text-align:right;">Laba Bersih</th>
              </tr>
            </thead>
            <tbody>
              ${chartRowsHtml || '<tr><td colspan="9" style="text-align:center;">Tidak ada data</td></tr>'}
            </tbody>
          </table>

          <h4>D. Analisis Stok &amp; Rekomendasi Restok</h4>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Menu</th>
                <th style="text-align:right;">Sisa Stok</th>
                <th style="text-align:right;">Terjual (7 Hari)</th>
                <th style="text-align:right;">Rata-rata / Hari</th>
                <th style="text-align:right;">Estimasi Habis</th>
                <th style="text-align:right;">Saran Restok</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${restockHtml || '<tr><td colspan="8" style="text-align:center;">Tidak ada menu terlacak</td></tr>'}
            </tbody>
          </table>

          <div class="sign">
            <div class="sign-box">
              <p>Ambarawa, ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}</p>
              <p style="margin-bottom:50px;">Pemilik Usaha (Owner)</p>
              <p><strong>( _______________________ )</strong></p>
            </div>
          </div>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 300);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500 font-medium">Memuat data analytics & laporan keuangan...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Period & Custom Date Range Filter */}
      <div className="bg-white/80 backdrop-blur-xl p-3 rounded-2xl shadow-sm border border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="px-2.5 text-gray-400">
            <Calendar size={18} />
          </div>
          <div className="w-px h-6 bg-gray-200 mr-1 hidden sm:block"></div>
          {[
            { key: 'today', label: 'Hari Ini' },
            { key: 'week', label: '7 Hari (Mingguan)' },
            { key: 'month', label: 'Bulan Ini' },
            { key: 'custom', label: 'Rentang Tanggal' },
          ].map(p => (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key as any)}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 ${
                period === p.key
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                  : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-200">
              <input
                type="date"
                value={customStart}
                onChange={e => setCustomStart(e.target.value)}
                className="bg-white border border-gray-200 text-gray-800 text-xs font-bold rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              <span className="text-gray-400 text-xs font-bold">s/d</span>
              <input
                type="date"
                value={customEnd}
                onChange={e => setCustomEnd(e.target.value)}
                className="bg-white border border-gray-200 text-gray-800 text-xs font-bold rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handlePrintDashboardPDF}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#001D3D] hover:bg-black text-white text-xs sm:text-sm font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
          >
            <Printer size={16} />
            <span>Cetak Laporan &amp; Analitik (PDF)</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Keuangan Utama (Hierarki 3 + 2: KPI Utama di atas, Rincian Biaya di bawah) */}
      <div className="space-y-4">
        {/* Baris 1: 3 Metrik Utama — Penjualan, Laba Kotor, Laba Bersih */}
        <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
          <Card
            title="Penjualan (Omzet)"
            icon={<Receipt size={18} />}
            tooltip="Total omzet dari transaksi lunas pada periode terpilih (tidak termasuk open bill, pending, atau refund)"
          >
            <p className="text-3xl font-black text-gray-900 tracking-tight tabular-nums">
              Rp {grossSales.toLocaleString('id-ID')}
            </p>
            <div className="flex items-center gap-2 mt-2.5 flex-wrap">
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md">
                {totalTransactions} Transaksi Lunas
              </span>
              {refundTransactions.length > 0 && (
                <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-md flex items-center gap-1">
                  <RotateCcw size={11} /> {refundTransactions.length} Refund (Rp {totalRefundAmount.toLocaleString('id-ID')})
                </span>
              )}
            </div>
          </Card>

          <Card
            title="Laba Kotor"
            icon={<Coins size={18} />}
            tooltip="Penjualan (Omzet) dikurangi Total Modal (HPP) produk terjual"
          >
            <p className={`text-3xl font-black tracking-tight tabular-nums ${grossProfit >= 0 ? 'text-blue-700' : 'text-red-600'}`}>
              Rp {grossProfit.toLocaleString('id-ID')}
            </p>
            <div className="flex items-center gap-2 mt-2.5">
              <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-md">
                Margin Kotor {grossMarginPct}%
              </span>
              <span className="text-[11px] text-gray-400 font-medium">Omzet − HPP</span>
            </div>
          </Card>

          <Card
            title="Laba Bersih"
            icon={<TrendingUp size={18} />}
            tooltip="Laba Kotor dikurangi Pengeluaran Operasional"
            className="ring-1 ring-emerald-100"
          >
            <div className="flex items-center justify-between gap-2">
              <p className={`text-3xl font-black tracking-tight tabular-nums ${netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                Rp {netProfit.toLocaleString('id-ID')}
              </p>
              <div className={`p-1.5 rounded-full shrink-0 ${netProfit >= 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                {netProfit >= 0 ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
              </div>
            </div>
            <p className="text-[11px] text-gray-500 font-medium mt-2.5">
              Laba Kotor − Pengeluaran Operasional
            </p>
          </Card>
        </div>

        {/* Baris 2: 2 Komponen Pengurang — Total Modal (HPP) & Pengeluaran Operasional */}
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
          <Card
            title="Total Modal (HPP)"
            icon={<Layers size={18} />}
            tooltip="Harga Pokok Penjualan (HPP) dari seluruh porsi menu yang terjual pada periode ini"
          >
            <div className="flex items-baseline justify-between gap-3 flex-wrap">
              <p className="text-2xl font-black text-amber-700 tracking-tight tabular-nums">
                Rp {totalCogs.toLocaleString('id-ID')}
              </p>
              <span className="text-xs font-semibold text-gray-500">
                Modal bahan baku per porsi terjual
              </span>
            </div>
          </Card>

          <Card
            title="Pengeluaran Operasional"
            icon={<Wallet size={18} />}
            tooltip="Catatan biaya operasional usaha (gas, listrik, perlengkapan, dll.) pada periode ini"
          >
            <div className="flex items-baseline justify-between gap-3 flex-wrap">
              <p className="text-2xl font-black text-rose-600 tracking-tight tabular-nums">
                Rp {totalExpenses.toLocaleString('id-ID')}
              </p>
              <span className="text-xs font-semibold text-gray-500">
                {filteredExpenses.length} catatan pengeluaran
              </span>
            </div>
          </Card>
        </div>
      </div>

      {/* Analisis Stok & Rekomendasi Restok */}
      {insights && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden">
          {/* Header */}
          <div className="px-6 py-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <ClipboardList size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Analisis Stok &amp; Rekomendasi Restok</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Perhitungan otomatis berdasarkan tren penjualan {insights.daysWindow} hari terakhir
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-gray-500 bg-gray-50 border border-gray-200/70 px-3 py-1.5 rounded-xl w-fit">
              Target stok operasional: 3 hari aktif
            </span>
          </div>

          {/* Ringkasan Operasional */}
          {insights.summaryInsights && insights.summaryInsights.length > 0 && (
            <div className="px-6 py-4 bg-gray-50/60 border-b border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-3">
              {insights.summaryInsights.map((text: string, idx: number) => {
                const isWarning = text.toLowerCase().includes('kritis') || text.toLowerCase().includes('belum diisi') || text.toLowerCase().includes('menipis');
                return (
                  <div
                    key={idx}
                    className="bg-white border border-gray-100 rounded-xl px-4 py-3 text-xs sm:text-[13px] text-gray-700 leading-relaxed flex items-start gap-2.5"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${
                        isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                    />
                    <span>{text}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tabel Rekomendasi Restok */}
          {insights.restockRecommendations && insights.restockRecommendations.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="text-[11px] text-gray-500 uppercase tracking-wider bg-white border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-3.5 font-bold">Menu</th>
                    <th className="px-4 py-3.5 font-bold text-right">Sisa Stok</th>
                    <th className="px-4 py-3.5 font-bold text-right">Terjual ({insights.daysWindow} Hari)</th>
                    <th className="px-4 py-3.5 font-bold text-right">Rata-rata / Hari Aktif</th>
                    <th className="px-4 py-3.5 font-bold text-right">Estimasi Habis</th>
                    <th className="px-4 py-3.5 font-bold text-right">Saran Restok</th>
                    <th className="px-6 py-3.5 font-bold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {insights.restockRecommendations.slice(0, 6).map((rec: any) => (
                    <tr key={rec.id_menu} className="hover:bg-gray-50/70 transition-colors">
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-gray-900">{rec.name}</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">{rec.reason}</p>
                      </td>
                      <td className={`px-4 py-3.5 text-right font-bold tabular-nums ${rec.currentStock <= 0 ? 'text-rose-600' : 'text-gray-900'}`}>
                        {rec.currentStock} porsi
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-gray-800 tabular-nums">
                        {rec.soldLastPeriod || 0} porsi
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-gray-600 tabular-nums">
                        {rec.avgDailySales > 0 ? `~${rec.avgDailySales} porsi/hari` : '0 porsi'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-gray-700 tabular-nums">
                        {rec.currentStock <= 0
                          ? 'Habis'
                          : rec.daysUntilStockout === null
                          ? 'Belum terjual'
                          : rec.daysUntilStockout > 7
                          ? '> 7 hari'
                          : `~${rec.daysUntilStockout} hari`}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {rec.suggestedRestock > 0 ? (
                          <span className="font-bold text-gray-900 bg-gray-100 px-2.5 py-1 rounded-lg">
                            +{rec.suggestedRestock} porsi
                          </span>
                        ) : (
                          <span className="text-gray-400 font-medium">Cukup</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        {rec.urgency === 'kritis' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-100">
                            <AlertTriangle size={12} /> Kritis
                          </span>
                        ) : rec.urgency === 'perhatian' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-100">
                            <AlertTriangle size={12} /> Perlu Restok
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                            <CheckCircle2 size={12} /> Aman
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Multi-View Business Charts and Top Products */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col">
          {/* Header + Chart Selector Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="text-emerald-500 bg-emerald-50 p-1.5 rounded-lg shrink-0">
                <TrendingUp size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wide">
                  {chartTab === 'revenue' && 'Tren Penjualan (Omzet), HPP & Laba Kotor'}
                  {chartTab === 'cashflow' && 'Arus Kas: Laba Kotor vs Pengeluaran vs Laba Bersih'}
                  {chartTab === 'volume' && 'Volume Operasional: Porsi Terjual & Jumlah Transaksi'}
                  {chartTab === 'channels' && 'Komposisi Metode Pembayaran & Tipe Pesanan'}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  {chartTab === 'revenue' && 'Perbandingan pendapatan kotor terhadap modal bahan baku (HPP) dan margin laba kotor'}
                  {chartTab === 'cashflow' && 'Memantau keuntungan bersih riil setelah dikurangi pengeluaran operasional harian'}
                  {chartTab === 'volume' && 'Identifikasi jam atau hari paling ramai untuk persiapan stok kuah & bahan baku'}
                  {chartTab === 'channels' && 'Proporsi transaksi Tunai vs Non-Tunai (QRIS) serta Makan di Tempat vs Bawa Pulang'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl shrink-0">
              {[
                { id: 'revenue', label: 'Omzet & Laba' },
                { id: 'cashflow', label: 'Arus Kas Bersih' },
                { id: 'volume', label: 'Jam / Hari Ramai' },
                { id: 'channels', label: 'Metode & Tipe' }
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => setChartTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    chartTab === t.id
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Body */}
          <div className="h-[340px] mt-4 -ml-2">
            {chartTab === 'revenue' && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.28}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorLabaKotor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.22}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 12 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} tickFormatter={(v: number) => `Rp${(v/1000)}k`} axisLine={false} tickLine={false} dx={-6} />
                  <Tooltip
                    formatter={(v: number, name: string) => [`Rp ${Number(v).toLocaleString('id-ID')}`, name]}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #f3f4f6', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.08)', padding: '10px 14px', fontWeight: 'bold' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }}/>
                  <Area type="monotone" dataKey="total" name="Penjualan (Omzet)" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorTotal)" />
                  <Area type="monotone" dataKey="labaKotor" name="Laba Kotor" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorLabaKotor)" />
                  <Area type="monotone" dataKey="hpp" name="Total Modal (HPP)" stroke="#d97706" strokeWidth={2} strokeDasharray="4 4" fillOpacity={0} />
                </AreaChart>
              </ResponsiveContainer>
            )}

            {chartTab === 'cashflow' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 12 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} tickFormatter={(v: number) => `Rp${(v/1000)}k`} axisLine={false} tickLine={false} dx={-6} />
                  <Tooltip
                    formatter={(v: number, name: string) => [`Rp ${Number(v).toLocaleString('id-ID')}`, name]}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #f3f4f6', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.08)', padding: '10px 14px', fontWeight: 'bold' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }}/>
                  <Bar dataKey="labaKotor" name="Laba Kotor" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="pengeluaran" name="Pengeluaran Ops." fill="#f43f5e" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="labaBersih" name="Laba Bersih" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {chartTab === 'volume' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 12 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} allowDecimals={false} axisLine={false} tickLine={false} dx={-6} />
                  <Tooltip
                    formatter={(v: number, name: string) => [
                      name.includes('Porsi') ? `${v} porsi` : `${v} transaksi`,
                      name
                    ]}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #f3f4f6', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.08)', padding: '10px 14px', fontWeight: 'bold' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }}/>
                  <Bar dataKey="porsi" name="Porsi Menu Terjual" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="transaksi" name="Jumlah Transaksi" fill="#001D3D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {chartTab === 'channels' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full items-center px-3 pt-2 overflow-y-auto">
                {/* Metode Pembayaran */}
                <div className="bg-gray-50/70 border border-gray-100 rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Metode Pembayaran</p>
                  {channelBreakdown.paymentData.map((item, idx) => {
                    const pct = grossSales > 0 ? Math.round((item.total / grossSales) * 100) : 0;
                    return (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-gray-800">{item.name} ({item.transaksi} trx)</span>
                          <span className="font-bold text-gray-900 tabular-nums">Rp {item.total.toLocaleString('id-ID')} ({pct}%)</span>
                        </div>
                        <div className="w-full h-2.5 bg-gray-200/70 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${idx === 0 ? 'bg-emerald-500' : 'bg-blue-600'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tipe Pesanan */}
                <div className="bg-gray-50/70 border border-gray-100 rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Tipe Pesanan Pelanggan</p>
                  {channelBreakdown.orderTypeData.map((item, idx) => {
                    const pct = grossSales > 0 ? Math.round((item.total / grossSales) * 100) : 0;
                    return (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-gray-800">{item.name} ({item.transaksi} trx)</span>
                          <span className="font-bold text-gray-900 tabular-nums">Rp {item.total.toLocaleString('id-ID')} ({pct}%)</span>
                        </div>
                        <div className="w-full h-2.5 bg-gray-200/70 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${idx === 0 ? 'bg-[#001D3D]' : 'bg-amber-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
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
                      <div className="min-w-0">
                        <p className="font-bold text-gray-800 text-[14px] truncate">{p.name}</p>
                        <p className="text-[11px] font-semibold text-gray-500">{p.qty} porsi terjual</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <p className="font-black text-gray-900 text-[14px]">Rp {p.revenue.toLocaleString('id-ID')}</p>
                      <p className="text-[11px] font-bold text-blue-600">Laba Rp {p.grossProfit.toLocaleString('id-ID')}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center h-full min-h-[250px] text-gray-400">
                <Package size={48} className="text-gray-200 mb-3" />
                <p className="text-sm font-medium">Belum ada data penjualan pada periode ini</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
