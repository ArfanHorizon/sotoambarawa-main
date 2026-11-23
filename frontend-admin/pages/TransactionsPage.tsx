import React, { useState, useEffect, useMemo } from 'react';
import { API_URL } from '../constants';
import { fetchWithAuth } from '../api';
import Modal from '../components/Modal';
import { Search, Filter, RefreshCw, FileText, Calendar, MoreVertical, XCircle, CheckCircle2, RotateCcw, Printer, User, UtensilsCrossed, CreditCard } from 'lucide-react';

const formatDateInput = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const TransactionsPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [menus, setMenus] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodPreset, setPeriodPreset] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [filter, setFilter] = useState({ search: '', startDate: '', endDate: '', status: '' });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);

  const applyPeriodPreset = (preset: 'all' | 'today' | 'week' | 'month') => {
    const now = new Date();
    setPeriodPreset(preset);
    if (preset === 'all') {
      setFilter(prev => ({ ...prev, startDate: '', endDate: '' }));
    } else if (preset === 'today') {
      const todayStr = formatDateInput(now);
      setFilter(prev => ({ ...prev, startDate: todayStr, endDate: todayStr }));
    } else if (preset === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      setFilter(prev => ({ ...prev, startDate: formatDateInput(start), endDate: formatDateInput(now) }));
    } else if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setFilter(prev => ({ ...prev, startDate: formatDateInput(start), endDate: formatDateInput(now) }));
    }
  };

  const fetchData = async () => {
    setIsRefreshing(true);
    try {
      const [tRes, eRes, mRes] = await Promise.all([
        fetchWithAuth('/api/transactions'),
        fetchWithAuth('/api/expenses'),
        fetchWithAuth('/api/menus')
      ]);
      if (tRes.ok) setTransactions(await tRes.json());
      if (eRes.ok) setExpenses(await eRes.json());
      if (mRes.ok) setMenus(await mRes.json());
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

  const handleRefund = async (t: any) => {
    const orderLabel = t.orderNo || `TRX-${t.id_transaction}`;
    if (!window.confirm(`Apakah Anda yakin ingin me-refund transaksi ${orderLabel}? Stok produk akan dikembalikan ke inventaris.`)) {
      return;
    }

    try {
      const res = await fetchWithAuth(`/api/transactions/${t.id_transaction}/refund`, {
        method: 'POST'
      });
      if (res.ok) {
        alert(`Transaksi ${orderLabel} berhasil di-refund! Stok telah dikembalikan.`);
        fetchData();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`Gagal refund: ${err.error || 'Terjadi kesalahan'}`);
      }
    } catch (e) {
      alert('Gagal memproses refund.');
    }
  };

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

  const financialSummary = useMemo(() => {
    const paid = filteredTransactions.filter(
      t => !['refund', 'cancelled', 'open', 'pending'].includes(t.status)
    );
    const refunds = filteredTransactions.filter(t => t.status === 'refund');
    const filteredExp = expenses.filter(e => {
      const d = new Date(e.date);
      if (filter.startDate && d < new Date(`${filter.startDate}T00:00:00`)) return false;
      if (filter.endDate && d > new Date(`${filter.endDate}T23:59:59`)) return false;
      return true;
    });

    const grossSales = paid.reduce((s, t) => s + (t.totalAmount || 0), 0);
    const totalCogs = paid.reduce((s, t) => {
      return s + (t.items || []).reduce((is: number, it: any) => is + getItemUnitCost(it) * (it.quantity || 0), 0);
    }, 0);
    const grossProfit = grossSales - totalCogs;
    const totalExpenses = filteredExp.reduce((s, e) => s + (e.amount || 0), 0);
    const netProfit = grossProfit - totalExpenses;
    const refundTotal = refunds.reduce((s, t) => s + (t.totalAmount || 0), 0);

    return {
      paidCount: paid.length,
      refundCount: refunds.length,
      refundTotal,
      grossSales,
      totalCogs,
      grossProfit,
      totalExpenses,
      netProfit,
      filteredExp
    };
  }, [filteredTransactions, expenses, filter.startDate, filter.endDate, menuCostById, menuCostByName]);

  const handlePrintFinancialPDF = () => {
    const win = window.open('', '_blank', 'width=960,height=800');
    if (!win) {
      window.print();
      return;
    }
    const periodLabel =
      periodPreset === 'today' ? `Harian (${filter.startDate})` :
      periodPreset === 'week' ? `Mingguan (${filter.startDate} s/d ${filter.endDate})` :
      periodPreset === 'month' ? `Bulanan (${filter.startDate} s/d ${filter.endDate})` :
      (filter.startDate || filter.endDate) ? `${filter.startDate || 'Awal'} s/d ${filter.endDate || 'Sekarang'}` :
      'Semua Periode';

    const rowsHtml = filteredTransactions.map((t, idx) => {
      const cogs = (t.items || []).reduce((s: number, it: any) => s + getItemUnitCost(it) * (it.quantity || 0), 0);
      const isPaid = !['refund', 'cancelled', 'open', 'pending'].includes(t.status);
      const gp = isPaid ? (t.totalAmount || 0) - cogs : 0;
      const itemsStr = (t.items || []).map((it: any) => `${it.quantity}x ${it.menuName}`).join(', ');
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${t.orderNo || `TRX-${t.id_transaction}`}</strong><br/><span style="color:#666;font-size:10px;">${t.customerName || 'Umum'}</span></td>
          <td>${new Date(t.createdAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}</td>
          <td>${itemsStr || '-'}</td>
          <td>${t.orderType || '-'} / ${t.paymentType || '-'}</td>
          <td style="text-align:right;">Rp ${(t.totalAmount || 0).toLocaleString('id-ID')}</td>
          <td style="text-align:right;">${isPaid ? `Rp ${cogs.toLocaleString('id-ID')}` : '-'}</td>
          <td style="text-align:right;font-weight:700;">${isPaid ? `Rp ${gp.toLocaleString('id-ID')}` : '-'}</td>
          <td>${statusConfig(t.status).label}</td>
        </tr>
      `;
    }).join('');

    const expRowsHtml = financialSummary.filteredExp.map((e, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${new Date(e.date).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</td>
        <td>${e.description || '-'}</td>
        <td style="text-align:right;color:#e11d48;font-weight:700;">Rp ${(e.amount || 0).toLocaleString('id-ID')}</td>
      </tr>
    `).join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Laporan Keuangan & Transaksi - Soto Bening Ambarawa</title>
          <style>
            @page { size: A4; margin: 14mm; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #1f2937; margin: 0; }
            .header { border-bottom: 2px solid #001D3D; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
            .title { font-size: 18px; font-weight: 800; color: #001D3D; margin: 0; }
            .subtitle { font-size: 11px; color: #6b7280; margin: 2px 0 0 0; }
            .summary-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 16px; }
            .box { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 10px; background: #f9fafb; }
            .box-label { font-size: 9px; text-transform: uppercase; color: #6b7280; font-weight: 700; }
            .box-val { font-size: 13px; font-weight: 800; margin-top: 3px; color: #111827; }
            h4 { font-size: 12px; color: #001D3D; margin: 14px 0 6px 0; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
            th, td { border: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; vertical-align: top; }
            th { background: #f3f4f6; font-size: 10px; text-transform: uppercase; color: #374151; }
            .sign { margin-top: 28px; display: flex; justify-content: flex-end; }
            .sign-box { text-align: center; width: 200px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">LAPORAN KEUANGAN &amp; TRANSAKSI POS</h1>
              <p class="subtitle">UMKM Soto Bening Ambarawa • Periode: <strong>${periodLabel}</strong></p>
            </div>
            <div style="text-align:right;font-size:10px;color:#6b7280;">
              Dicetak: ${new Date().toLocaleString('id-ID')}
            </div>
          </div>

          <div class="summary-grid">
            <div class="box">
              <div class="box-label">Penjualan (Omzet)</div>
              <div class="box-val">Rp ${financialSummary.grossSales.toLocaleString('id-ID')}</div>
              <div style="font-size:9px;color:#059669;">${financialSummary.paidCount} Transaksi Lunas</div>
            </div>
            <div class="box">
              <div class="box-label">Total Modal (HPP)</div>
              <div class="box-val" style="color:#b45309;">Rp ${financialSummary.totalCogs.toLocaleString('id-ID')}</div>
            </div>
            <div class="box">
              <div class="box-label">Laba Kotor</div>
              <div class="box-val" style="color:#1d4ed8;">Rp ${financialSummary.grossProfit.toLocaleString('id-ID')}</div>
              <div style="font-size:9px;color:#6b7280;">Omzet − HPP</div>
            </div>
            <div class="box">
              <div class="box-label">Pengeluaran Ops.</div>
              <div class="box-val" style="color:#e11d48;">Rp ${financialSummary.totalExpenses.toLocaleString('id-ID')}</div>
            </div>
            <div class="box">
              <div class="box-label">Laba Bersih</div>
              <div class="box-val" style="color:${financialSummary.netProfit >= 0 ? '#059669' : '#dc2626'};">Rp ${financialSummary.netProfit.toLocaleString('id-ID')}</div>
              <div style="font-size:9px;color:#6b7280;">Laba Kotor − Pengeluaran</div>
            </div>
          </div>

          <h4>A. Rincian Transaksi (${filteredTransactions.length} Data)</h4>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>No. Order / Pelanggan</th>
                <th>Waktu</th>
                <th>Item Menu</th>
                <th>Tipe / Metode</th>
                <th style="text-align:right;">Omzet</th>
                <th style="text-align:right;">Modal (HPP)</th>
                <th style="text-align:right;">Laba Kotor</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="9" style="text-align:center;">Tidak ada data transaksi</td></tr>'}
            </tbody>
          </table>

          <h4>B. Rincian Pengeluaran Operasional (${financialSummary.filteredExp.length} Catatan)</h4>
          <table>
            <thead>
              <tr>
                <th style="width:40px;">No</th>
                <th style="width:140px;">Tanggal</th>
                <th>Deskripsi Pengeluaran</th>
                <th style="width:140px;text-align:right;">Nominal</th>
              </tr>
            </thead>
            <tbody>
              ${expRowsHtml || '<tr><td colspan="4" style="text-align:center;">Tidak ada catatan pengeluaran pada periode ini</td></tr>'}
            </tbody>
          </table>

          <div class="sign">
            <div class="sign-box">
              <p>Ambarawa, ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}</p>
              <p style="margin-bottom:55px;">Pemilik Usaha (Owner)</p>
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

  const handlePrintReceipt = (trx: any) => {
    const win = window.open('', '_blank', 'width=360,height=600');
    if (!win) {
      window.print();
      return;
    }
    const itemsHtml = (trx.items || [])
      .map((it: any) => `
        <div style="margin-bottom:6px;">
          <div style="font-weight:700;">${it.menuName || '-'}</div>
          ${it.notes ? `<div style="font-size:10px;color:#555;font-style:italic;padding-left:8px;">* ${it.notes}</div>` : ''}
          <div style="display:flex;justify-content:space-between;">
            <span>${it.quantity} x Rp ${Number(it.price || 0).toLocaleString('id-ID')}</span>
            <span style="font-weight:700;">Rp ${((it.quantity || 0) * (it.price || 0)).toLocaleString('id-ID')}</span>
          </div>
        </div>
      `)
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Struk ${trx.orderNo || `TRX-${trx.id_transaction}`}</title>
          <style>
            body { font-family: 'Courier New', monospace; font-size: 12px; width: 280px; margin: 0 auto; padding: 12px; color: #111; }
            .center { text-align: center; }
            .dash { border-top: 1px dashed #666; margin: 8px 0; }
            .row { display: flex; justify-content: space-between; margin: 3px 0; }
            @media print { body { margin: 0; padding: 4px; } }
          </style>
        </head>
        <body>
          <div class="center">
            <div style="font-weight:900;font-size:14px;">SOTO BENING AMBARAWA</div>
            <div style="font-size:11px;">Cita Rasa Otentik Gurih &amp; Segar</div>
          </div>
          <div class="dash"></div>
          <div class="row"><span>No. Order</span><strong>${trx.orderNo || `TRX-${trx.id_transaction}`}</strong></div>
          <div class="row"><span>Waktu</span><span>${new Date(trx.createdAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}</span></div>
          <div class="row"><span>Kasir</span><span>${(!trx.cashierName || trx.cashierName === '-') ? 'Owner' : trx.cashierName}</span></div>
          <div class="row"><span>Pelanggan</span><span>${trx.customerName || 'Umum / Guest'}</span></div>
          <div class="row"><span>Tipe / Bayar</span><span>${trx.orderType || 'Dine In'} / ${trx.paymentType || 'CASH'}</span></div>
          <div class="dash"></div>
          ${itemsHtml}
          <div class="dash"></div>
          <div class="row" style="font-weight:900;font-size:14px;">
            <span>TOTAL</span>
            <span>Rp ${Number(trx.totalAmount || 0).toLocaleString('id-ID')}</span>
          </div>
          <div class="dash"></div>
          <div class="center" style="font-size:11px;margin-top:8px;">Terima Kasih Atas Kunjungan Anda!</div>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 250);
  };

  const statusConfig = (status: string) => {
    const map: Record<string, { bg: string, text: string, label: string, icon: React.ReactNode }> = {
      completed: { bg: 'bg-emerald-50', text: 'text-emerald-700', label: 'Selesai / Siap Saji', icon: <CheckCircle2 size={12}/> },
      pending: { bg: 'bg-amber-50', text: 'text-amber-700', label: 'Menunggu Pembayaran', icon: <RefreshCw size={12} className="animate-spin-slow"/> },
      confirmed: { bg: 'bg-blue-50', text: 'text-blue-700', label: 'Dimasak', icon: <CheckCircle2 size={12}/> },
      open: { bg: 'bg-amber-50', text: 'text-amber-800', label: 'Open Bill', icon: <RefreshCw size={12}/> },
      cancelled: { bg: 'bg-red-50', text: 'text-red-700', label: 'Dibatalkan', icon: <XCircle size={12}/> },
      refund: { bg: 'bg-rose-50', text: 'text-rose-700 font-bold', label: 'Di-refund', icon: <RotateCcw size={12}/> }
    };
    return map[status] || { bg: 'bg-gray-50', text: 'text-gray-700', label: status || '-', icon: null };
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
      <div className="bg-white/80 backdrop-blur-xl p-4 rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 space-y-3">
        {/* Top Row: Quick Period Presets + Print Financial Report PDF */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mr-1 flex items-center gap-1.5">
              <Calendar size={15} /> Periode Laporan:
            </span>
            {[
              { id: 'all', label: 'Semua' },
              { id: 'today', label: 'Harian (Hari Ini)' },
              { id: 'week', label: 'Mingguan (7 Hari)' },
              { id: 'month', label: 'Bulanan (Bulan Ini)' },
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPeriodPreset(p.id as any)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  periodPreset === p.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200/70'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handlePrintFinancialPDF}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#001D3D] hover:bg-black text-white text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
          >
            <Printer size={15} />
            <span>Cetak Laporan Keuangan (PDF)</span>
          </button>
        </div>

        {/* Bottom Row: Search, Custom Date Range, Status Filter */}
        <div className="flex flex-col lg:flex-row items-center gap-3">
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
              className="bg-gray-50 border-none text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-emerald-500/20 focus:bg-white block w-full pl-11 p-2.5 transition-all"
            />
          </div>

          {/* Date Filter */}
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <input 
              type="date" 
              value={filter.startDate} 
              onChange={e => {
                setPeriodPreset('custom');
                setFilter({ ...filter, startDate: e.target.value });
              }} 
              className="bg-gray-50 border-none text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 w-full lg:w-auto p-2.5 transition-all"
            />
            <span className="text-gray-400 font-medium">—</span>
            <input 
              type="date" 
              value={filter.endDate} 
              onChange={e => {
                setPeriodPreset('custom');
                setFilter({ ...filter, endDate: e.target.value });
              }} 
              className="bg-gray-50 border-none text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 w-full lg:w-auto p-2.5 transition-all"
            />
          </div>

          {/* Status Filter */}
          <div className="w-full lg:w-auto flex-grow flex justify-end gap-2">
            <select 
              value={filter.status} 
              onChange={e => setFilter({ ...filter, status: e.target.value })} 
              className="bg-gray-50 border-none text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500/20 p-2.5 transition-all outline-none"
            >
              <option value="">Semua Status</option>
              <option value="completed">Selesai / Siap Saji</option>
              <option value="confirmed">Dimasak</option>
              <option value="pending">Menunggu Pembayaran</option>
              <option value="open">Open Bill</option>
              <option value="cancelled">Dibatalkan</option>
              <option value="refund">Di-refund</option>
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
      </div>

      {/* Ringkasan Laporan Keuangan pada Periode Terpilih */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs">
          <p className="text-[11px] font-bold text-gray-400 uppercase">Penjualan (Omzet)</p>
          <p className="text-lg font-black text-gray-900 mt-1 tabular-nums">Rp {financialSummary.grossSales.toLocaleString('id-ID')}</p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">{financialSummary.paidCount} transaksi lunas</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs">
          <p className="text-[11px] font-bold text-gray-400 uppercase">Total Modal (HPP)</p>
          <p className="text-lg font-black text-amber-700 mt-1 tabular-nums">Rp {financialSummary.totalCogs.toLocaleString('id-ID')}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">Modal produk terjual</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs">
          <p className="text-[11px] font-bold text-gray-400 uppercase">Laba Kotor</p>
          <p className="text-lg font-black text-blue-700 mt-1 tabular-nums">Rp {financialSummary.grossProfit.toLocaleString('id-ID')}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">Omzet − HPP</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs">
          <p className="text-[11px] font-bold text-gray-400 uppercase">Pengeluaran Ops.</p>
          <p className="text-lg font-black text-rose-600 mt-1 tabular-nums">Rp {financialSummary.totalExpenses.toLocaleString('id-ID')}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">{financialSummary.filteredExp.length} catatan</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-emerald-100 shadow-xs col-span-2 sm:col-span-1">
          <p className="text-[11px] font-bold text-gray-400 uppercase">Laba Bersih</p>
          <p className={`text-lg font-black mt-1 tabular-nums ${financialSummary.netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            Rp {financialSummary.netProfit.toLocaleString('id-ID')}
          </p>
          <p className="text-[11px] text-gray-400 mt-0.5">Laba Kotor − Pengeluaran</p>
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
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg ${conf.bg} ${conf.text}`}>
                        {conf.icon}
                        {conf.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button 
                          onClick={() => setSelectedReceipt(t)}
                          className="p-2 text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all" 
                          title="Lihat & Cetak Struk"
                        >
                          <FileText size={18} />
                        </button>
                        {t.status === 'completed' && (
                          <button 
                            onClick={() => handleRefund(t)}
                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all" 
                            title="Refund/Batalkan"
                          >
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

      {/* Receipt Modal */}
      <Modal isOpen={!!selectedReceipt} onClose={() => setSelectedReceipt(null)} title={`Detail Struk #${selectedReceipt?.orderNo || selectedReceipt?.id_transaction || ''}`}>
        {selectedReceipt && (
          <div className="space-y-6 text-gray-800">
            <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-100 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400 font-medium">No. Transaksi</span>
                <span className="font-bold text-gray-900">{selectedReceipt.orderNo || `TRX-${selectedReceipt.id_transaction}`}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 font-medium">Waktu</span>
                <span className="font-semibold text-gray-700">{new Date(selectedReceipt.createdAt).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400 font-medium">Kasir</span>
                <span className="font-semibold text-gray-700">{selectedReceipt.cashierName || 'Owner'}</span>
              </div>
              {selectedReceipt.customerName && (
                <div className="flex justify-between">
                  <span className="text-gray-400 font-medium">Pelanggan</span>
                  <span className="font-bold text-blue-600">{selectedReceipt.customerName}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-1 border-t border-gray-200/60">
                <span className="text-gray-400 font-medium">Tipe / Metode</span>
                <div className="flex gap-2">
                  <span className="bg-purple-50 text-purple-700 font-bold px-2 py-0.5 rounded text-[10px] uppercase">
                    {selectedReceipt.orderType || 'Dine In'}
                  </span>
                  <span className="bg-orange-50 text-orange-700 font-bold px-2 py-0.5 rounded text-[10px] uppercase">
                    {selectedReceipt.paymentType || 'CASH'}
                  </span>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400 font-medium">Status</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${statusConfig(selectedReceipt.status).bg} ${statusConfig(selectedReceipt.status).text}`}>
                  {statusConfig(selectedReceipt.status).label}
                </span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Rincian Item</h4>
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden bg-white">
                {(selectedReceipt.items || []).map((it: any, idx: number) => (
                  <div key={idx} className="p-3.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-gray-900">{it.menuName}</p>
                      <p className="text-gray-400 mt-0.5 font-medium">
                        {it.quantity} x Rp {Number(it.price).toLocaleString('id-ID')}
                      </p>
                    </div>
                    <span className="font-bold text-gray-900 text-sm">
                      Rp {(it.quantity * it.price).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100 flex items-center justify-between">
              <span className="font-bold text-gray-700 text-sm">Total Pembayaran</span>
              <span className="text-2xl font-black text-emerald-700">
                Rp {(selectedReceipt.totalAmount || 0).toLocaleString('id-ID')}
              </span>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => handlePrintReceipt(selectedReceipt)}
                className="flex-1 py-3 px-4 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
              >
                <Printer size={16} /> Cetak Struk
              </button>
              {selectedReceipt.status === 'completed' && (
                <button
                  type="button"
                  onClick={() => {
                    const trx = selectedReceipt;
                    setSelectedReceipt(null);
                    handleRefund(trx);
                  }}
                  className="py-3 px-5 rounded-xl bg-rose-50 text-rose-600 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-rose-100 transition-colors"
                >
                  <RotateCcw size={16} /> Refund Transaksi
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default TransactionsPage;