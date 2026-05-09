import { useState, useEffect } from 'react'
import { Search, Calendar, Filter, ChevronLeft, ChevronRight, Printer, Send, ReceiptText, X, ArrowLeft, User, BarChart3, Clock, Wallet, LayoutGrid, Sparkles, TrendingUp, Download, CheckCircle2 } from 'lucide-react'

const API = 'http://localhost:3001'

export default function TransactionHistory({ onBack, hideHeader = false }) {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showPeriod, setShowPeriod] = useState(false)
  const [showFilter, setShowFilter] = useState(false)
  const [selectedTrx, setSelectedTrx] = useState(null)
  const [detailTab, setDetailTab] = useState('pesanan')

  // Filters
  const [periodLabel, setPeriodLabel] = useState('Hari ini')
  const [startDate, setStartDate] = useState(() => {
    const d = new Date(); d.setHours(0,0,0,0); return d;
  })
  const [endDate, setEndDate] = useState(() => {
    const d = new Date(); d.setHours(23,59,59,999); return d;
  })
  const [statusFilter, setStatusFilter] = useState('Semua Status')
  const [methodFilter, setMethodFilter] = useState('Semua Metode')

  useEffect(() => {
    fetchTransactions()
  }, [])

  const fetchTransactions = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token') || ''
      const res = await fetch(`${API}/api/transactions`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      })
      if (res.ok) {
        setTransactions(await res.json())
      } else {
        const res2 = await fetch(`${API}/api/transactions`)
        if (res2.ok) setTransactions(await res2.json())
      }
    } catch (e) {
      console.error('Failed to fetch transactions', e)
    } finally {
      setLoading(false)
    }
  }

  // Apply filters
  const filtered = transactions.filter(t => {
    const date = new Date(t.createdAt)
    if (date < startDate || date > endDate) return false
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      const match = (t.orderNo || '').toLowerCase().includes(q)
        || t.items?.some(i => i.menuName.toLowerCase().includes(q))
      if (!match) return false
    }
    if (methodFilter !== 'Semua Metode') {
      if (methodFilter === 'Tunai' && t.paymentType !== 'CASH') return false
      if (methodFilter === 'Non-Tunai' && t.paymentType === 'CASH') return false
      if (methodFilter === 'QRIS' && t.paymentType !== 'QRIS') return false
    }
    return true
  })

  // Group by date
  const grouped = {}
  filtered.forEach(t => {
    const dateKey = new Date(t.createdAt).toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    if (!grouped[dateKey]) grouped[dateKey] = { transactions: [], total: 0 }
    grouped[dateKey].transactions.push(t)
    grouped[dateKey].total += t.totalAmount
  })

  const formatTime = (dateStr) => {
    return new Date(dateStr).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  }

  const setQuickPeriod = (label) => {
    const now = new Date()
    let start = new Date()
    start.setHours(0,0,0,0)

    if (label === 'Hari ini') {
    } else if (label === '7 hari terakhir') {
      start.setDate(now.getDate() - 7)
    } else if (label === '30 hari terakhir') {
      start.setDate(now.getDate() - 30)
    }

    setStartDate(start)
    const end = new Date()
    end.setHours(23,59,59,999)
    setEndDate(end)
    setPeriodLabel(label)
  }

  if (selectedTrx) {
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={() => setSelectedTrx(null)} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ArrowLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Detail Transaksi</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">{selectedTrx.orderNo || `TRX-${selectedTrx.id_transaction}`}</p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar relative z-10 pb-24">
           {/* Amount Header Card */}
           <div className="p-6">
              <div className="bg-[#001D3D] rounded-[2.5rem] p-8 text-white shadow-2xl shadow-blue-900/30 relative overflow-hidden group">
                 <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:scale-110 transition-transform duration-1000" />
                 <div className="relative z-10">
                    <div className="flex justify-between items-start mb-6">
                       <p className="text-[10px] font-black text-blue-200 uppercase tracking-[0.4em]">Total Payment</p>
                       <div className="bg-emerald-400 text-[#001D3D] px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest shadow-lg shadow-emerald-400/30">
                          SUCCESS
                       </div>
                    </div>
                    <h2 className="text-5xl font-black tracking-tighter leading-none mb-2">Rp{selectedTrx.totalAmount.toLocaleString('id-ID')}</h2>
                    <div className="flex items-center gap-2 text-[10px] font-black text-blue-200/60 uppercase tracking-widest">
                       <Clock size={12} />
                       <span>{new Date(selectedTrx.createdAt).toLocaleString('id-ID', {hour:'2-digit', minute:'2-digit'})} • {selectedTrx.paymentType}</span>
                    </div>
                 </div>
              </div>
           </div>

           {/* Tabbed Info */}
           <div className="px-6 space-y-8">
              {/* Tabs Switcher */}
              <div className="flex p-1.5 bg-gray-50/80 backdrop-blur-sm rounded-[1.5rem] border border-gray-100">
                {['Pesanan', 'Pelanggan', 'Detail'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setDetailTab(tab.toLowerCase())}
                    className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-[1rem] transition-all duration-300 ${
                      detailTab === tab.toLowerCase()
                        ? 'bg-white text-[#001D3D] shadow-xl shadow-blue-900/5'
                        : 'text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Tab Content Area */}
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                 {detailTab === 'pesanan' && (
                   <div className="space-y-6">
                      <div className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm relative overflow-hidden">
                         <div className="absolute top-0 right-0 w-24 h-24 bg-gray-50 rounded-full blur-xl translate-x-1/2 -translate-y-1/2 opacity-50" />
                         <div className="flex items-center gap-4 mb-8">
                            <div className="w-10 h-10 bg-blue-50 rounded-[1rem] flex items-center justify-center text-[#001D3D]">
                               <ReceiptText size={20} />
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-gray-300">Transaction Items</span>
                         </div>
                         <div className="space-y-5">
                            {(selectedTrx.items || []).map((item, i) => (
                              <div key={i} className="flex justify-between items-start group">
                                <div className="flex flex-col">
                                   <span className="font-black text-base text-gray-900 tracking-tight leading-tight">{item.menuName}</span>
                                   <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest mt-1.5">{item.quantity} Units × Rp{item.price.toLocaleString('id-ID')}</span>
                                </div>
                                <span className="font-black text-base text-[#001D3D] tracking-tighter">Rp{(item.price * item.quantity).toLocaleString('id-ID')}</span>
                              </div>
                            ))}
                         </div>
                         <div className="mt-10 pt-10 border-t border-dashed border-gray-100">
                            <div className="flex justify-between items-center">
                               <span className="text-[10px] font-black text-gray-300 uppercase tracking-[0.2em]">Grand Total</span>
                               <span className="text-3xl font-black text-[#001D3D] tracking-tighter leading-none">Rp{selectedTrx.totalAmount.toLocaleString('id-ID')}</span>
                            </div>
                         </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                         <button onClick={() => window.print()} className="flex items-center justify-center gap-3 py-6 bg-gray-50 text-[#001D3D] rounded-[2rem] font-black text-xs uppercase tracking-widest hover:bg-[#001D3D] hover:text-white transition-all active:scale-95 shadow-sm border border-gray-100">
                            <Printer size={20} />
                            Cetak Struk
                         </button>
                         <button className="flex items-center justify-center gap-3 py-6 bg-gray-50 text-[#001D3D] rounded-[2rem] font-black text-xs uppercase tracking-widest hover:bg-[#001D3D] hover:text-white transition-all active:scale-95 shadow-sm border border-gray-100">
                            <Download size={20} />
                            Export PDF
                         </button>
                      </div>
                   </div>
                 )}

                 {detailTab === 'pelanggan' && (
                    <div className="bg-white rounded-[2.5rem] p-10 border border-gray-100 shadow-sm relative overflow-hidden">
                       <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50/50 rounded-full blur-3xl translate-x-1/2 -translate-y-1/2" />
                       {selectedTrx.customerName ? (
                         <div className="flex flex-col items-center text-center relative z-10">
                            <div className="w-24 h-24 bg-blue-50 rounded-[2rem] flex items-center justify-center mb-8 shadow-xl shadow-blue-900/5">
                               <User className="text-[#001D3D]" size={42} strokeWidth={2.5} />
                            </div>
                            <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.4em] mb-3">Consumer ID Profile</p>
                            <h3 className="font-black text-3xl text-gray-900 tracking-tighter mb-2">{selectedTrx.customerName}</h3>
                            <div className="bg-blue-50 text-[#001D3D] px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest mb-10">
                               PREMIUM ACCOUNT
                            </div>
                            
                            <div className="w-full pt-10 border-t border-gray-50 grid grid-cols-2 gap-6">
                               <div className="text-center p-6 bg-gray-50/50 rounded-[1.5rem] border border-gray-100">
                                  <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest mb-2">Rewards</p>
                                  <p className="font-black text-lg text-[#001D3D] tracking-tighter leading-none">+12 Poin</p>
                               </div>
                               <div className="text-center p-6 bg-gray-50/50 rounded-[1.5rem] border border-gray-100">
                                  <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest mb-2">Status</p>
                                  <p className="font-black text-lg text-emerald-500 uppercase tracking-tighter leading-none">VERIFIED</p>
                               </div>
                            </div>
                         </div>
                       ) : (
                         <div className="flex flex-col items-center justify-center py-24 opacity-30">
                            <div className="w-20 h-20 bg-gray-50 rounded-[2rem] flex items-center justify-center mb-6">
                               <User size={42} className="text-gray-300" />
                            </div>
                            <p className="text-[10px] font-black uppercase tracking-widest">Guest Transaction</p>
                            <p className="text-[9px] font-bold mt-1 text-gray-400 uppercase tracking-widest">No member data linked</p>
                         </div>
                       )}
                    </div>
                 )}

                 {detailTab === 'detail' && (
                    <div className="bg-white rounded-[2.5rem] p-10 border border-gray-100 shadow-sm space-y-2 relative overflow-hidden">
                       <div className="absolute top-0 right-0 w-32 h-32 bg-gray-50 rounded-full blur-3xl translate-x-1/2 -translate-y-1/2 opacity-50" />
                       <DetailRow icon={<Clock size={18} />} label="Transaction Time" value={new Date(selectedTrx.createdAt).toLocaleString('id-ID', {day:'2-digit', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit'})} />
                       <DetailRow icon={<Wallet size={18} />} label="Payment Method" value={selectedTrx.paymentType} />
                       <DetailRow icon={<User size={18} />} label="Operator Name" value={selectedTrx.cashierName || 'Administrator'} />
                       <DetailRow icon={<LayoutGrid size={18} />} label="Service Category" value={selectedTrx.orderType} />
                       <DetailRow icon={<ReceiptText size={18} />} label="Master Invoice ID" value={selectedTrx.orderNo || `INV-${selectedTrx.id_transaction}`} />
                    </div>
                 )}
              </div>
           </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

      {/* Header */}
      {!hideHeader && (
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={onBack} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Riwayat Transaksi</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Financial Audit Logs</p>
          </div>
          <div className="w-10 h-10 flex items-center justify-center bg-blue-50 text-[#001D3D] rounded-xl">
             <BarChart3 size={18} />
          </div>
        </header>
      )}

      {/* Search & Overview Stats */}
      <div className="p-6 space-y-6 relative z-10">
        <div className="relative group">
           <Search size={18} className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-[#001D3D] transition-colors" />
           <input
            type="text"
            placeholder="Cari No. Order atau Menu.."
            className="w-full pl-16 pr-6 py-5 bg-gray-50/50 border border-gray-200 rounded-[2rem] focus:bg-white focus:border-[#001D3D] focus:ring-4 focus:ring-[#001D3D]/5 outline-none transition-all font-bold text-sm shadow-sm placeholder:text-gray-300"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
           <div className="bg-[#001D3D] rounded-[2.5rem] p-8 text-white shadow-2xl shadow-blue-900/20 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full blur-xl -translate-y-1/2 translate-x-1/2 group-hover:scale-150 transition-transform duration-1000" />
              <div className="relative z-10">
                 <p className="text-[9px] font-black uppercase tracking-[0.4em] text-blue-200/60 mb-2">Total Sales</p>
                 <h3 className="text-2xl font-black tracking-tighter leading-none">Rp{Object.values(grouped)[0]?.total.toLocaleString('id-ID') || '0'}</h3>
                 <div className="flex items-center gap-1 mt-3 text-emerald-400">
                    <TrendingUp size={10} />
                    <span className="text-[8px] font-black uppercase tracking-widest">Healthy</span>
                 </div>
              </div>
           </div>
           <div className="bg-gray-50/50 rounded-[2.5rem] p-8 border border-gray-100 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-white rounded-full blur-xl -translate-y-1/2 translate-x-1/2" />
              <div className="relative z-10">
                 <p className="text-[9px] font-black uppercase tracking-[0.4em] text-gray-300 mb-2">Order Count</p>
                 <h3 className="text-2xl font-black tracking-tighter text-[#001D3D] leading-none">{filtered.length} <span className="text-[10px] font-black uppercase text-gray-300 ml-1 tracking-widest">SKU</span></h3>
                 <div className="mt-3 flex gap-1">
                    <div className="w-4 h-1 bg-emerald-500 rounded-full" />
                    <div className="w-1 h-1 bg-gray-200 rounded-full" />
                    <div className="w-1 h-1 bg-gray-200 rounded-full" />
                 </div>
              </div>
           </div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-6 pb-48 relative z-10">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 opacity-50">
             <div className="w-12 h-12 border-4 border-gray-100 border-t-[#001D3D] rounded-full animate-spin mb-6" />
             <p className="text-[10px] font-black uppercase tracking-widest text-[#001D3D]">Auditing Records...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-24 text-center">
             <div className="w-24 h-24 bg-gray-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6">
                <BarChart3 size={42} className="text-gray-200" />
             </div>
             <h3 className="font-black text-gray-400 text-sm uppercase tracking-widest">Arsip Tidak Ditemukan</h3>
             <p className="text-[10px] text-gray-300 font-bold mt-1">Coba sesuaikan filter rentang waktu Anda</p>
          </div>
        ) : (
          Object.entries(grouped).map(([dateLabel, data]) => (
            <div key={dateLabel} className="mt-10 first:mt-2 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="flex justify-between items-baseline mb-6 px-4">
                <p className="text-[10px] font-black text-[#001D3D] uppercase tracking-[0.3em] bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100">{dateLabel}</p>
                <div className="flex items-center gap-3">
                   <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                   <p className="text-sm font-black text-[#001D3D] tracking-tighter">Rp{data.total.toLocaleString('id-ID')}</p>
                </div>
              </div>

              <div className="space-y-4">
                {data.transactions.map(t => (
                  <button
                    key={t.id_transaction}
                    onClick={() => { setSelectedTrx(t); setDetailTab('pesanan'); }}
                    className="w-full bg-white rounded-[2.5rem] border border-gray-100 p-8 text-left shadow-sm hover:shadow-2xl hover:border-[#001D3D] transition-all active:scale-[0.98] group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 bg-gray-50 rounded-full blur-xl translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
                    
                    <div className="flex items-start justify-between mb-6 relative z-10">
                       <div className="flex flex-col">
                          <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1 group-hover:text-[#001D3D] transition-colors">{t.orderNo || `TRX-${t.id_transaction}`}</p>
                          <h4 className="font-black text-2xl text-gray-900 tracking-tighter leading-none">Rp{t.totalAmount.toLocaleString('id-ID')}</h4>
                       </div>
                       <div className="bg-emerald-50 text-emerald-500 px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-[0.2em] border border-emerald-100/50">
                          SUCCESS
                       </div>
                    </div>
                    
                    <div className="flex items-center justify-between pt-6 border-t border-gray-50 relative z-10">
                       <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-300 group-hover:bg-blue-50 group-hover:text-[#001D3D] transition-all duration-500">
                             <Clock size={16} />
                          </div>
                          <div className="flex flex-col">
                             <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{formatTime(t.createdAt)}</span>
                             <span className="text-[9px] font-bold text-gray-300 uppercase">{t.paymentType}</span>
                          </div>
                       </div>
                       <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-200 group-hover:bg-[#001D3D] group-hover:text-white transition-all duration-500">
                          <ChevronRight size={18} strokeWidth={3} />
                       </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modern Filter Toolbar */}
      <div className="fixed bottom-0 left-0 right-0 p-8 bg-gradient-to-t from-white via-white/80 to-transparent pointer-events-none z-[150]">
        <div className="max-w-md mx-auto pointer-events-auto">
          <div className="bg-[#001D3D] rounded-[2.5rem] shadow-2xl p-2.5 flex text-white relative overflow-hidden border border-white/10">
             <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-3xl" />
             
             <button
               onClick={() => setShowPeriod(true)}
               className="flex-1 flex items-center justify-center gap-4 py-5 rounded-[1.8rem] hover:bg-white/10 transition-all active:scale-[0.97] group relative z-10"
             >
               <Calendar size={20} className="text-blue-300 group-hover:scale-110 transition-transform" />
               <span className="text-[11px] font-black uppercase tracking-[0.2em]">Periode</span>
             </button>
             
             <div className="w-px bg-white/10 my-3" />
             
             <button
               onClick={() => setShowFilter(true)}
               className="flex-1 flex items-center justify-center gap-4 py-5 rounded-[1.8rem] hover:bg-white/10 transition-all active:scale-[0.97] group relative z-10"
             >
               <Filter size={20} className="text-blue-300 group-hover:scale-110 transition-transform" />
               <span className="text-[11px] font-black uppercase tracking-[0.2em]">Analitik</span>
             </button>
          </div>
        </div>
      </div>

      {/* Period Sheet */}
      {showPeriod && (
        <div className="fixed inset-0 bg-[#001D3D]/40 z-[400] flex items-end justify-center backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setShowPeriod(false)}>
          <div className="bg-white rounded-t-[3.5rem] w-full max-w-md p-10 space-y-10 animate-in slide-in-from-bottom duration-500 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-black text-3xl tracking-tighter text-[#001D3D]">Periode Data</h3>
                <p className="text-[9px] text-gray-300 font-black uppercase tracking-[0.3em] mt-1">Select Report Interval</p>
              </div>
              <button onClick={() => setShowPeriod(false)} className="w-14 h-14 flex items-center justify-center bg-gray-50 rounded-2xl text-gray-400 hover:text-[#001D3D] transition-all active:scale-90"><X size={28} /></button>
            </div>

            <div className="bg-gray-50/50 rounded-[2rem] p-8 border border-gray-100 flex items-center justify-between relative overflow-hidden">
               <div className="absolute top-0 right-0 w-24 h-24 bg-white/80 rounded-full blur-2xl" />
               <div className="flex items-center gap-5 relative z-10">
                  <div className="w-14 h-14 bg-white rounded-[1.2rem] flex items-center justify-center text-[#001D3D] shadow-xl shadow-blue-900/5">
                     <Calendar size={24} />
                  </div>
                  <div className="flex flex-col">
                     <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Active Range:</span>
                     <span className="text-sm font-black text-gray-800 tracking-tight">
                       {startDate.toLocaleDateString('id-ID', {day:'numeric', month:'short'})} — {endDate.toLocaleDateString('id-ID', {day:'numeric', month:'short', year:'numeric'})}
                     </span>
                  </div>
               </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {['Hari ini', '7 hari terakhir', '30 hari terakhir'].map(label => (
                <button
                  key={label}
                  onClick={() => setQuickPeriod(label)}
                  className={`w-full flex items-center justify-between p-6 rounded-[2rem] border-2 transition-all duration-300 ${
                    periodLabel === label
                      ? 'bg-[#001D3D] border-[#001D3D] text-white shadow-2xl shadow-blue-900/20'
                      : 'bg-white border-gray-100 text-gray-400 hover:border-gray-300'
                  }`}
                >
                  <span className="text-[11px] font-black uppercase tracking-[0.2em]">{label}</span>
                  <div className={`w-3 h-3 rounded-full transition-all ${periodLabel === label ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]' : 'bg-gray-100'}`} />
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowPeriod(false)}
              className="w-full py-6 bg-[#001D3D] text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.3em] shadow-2xl shadow-blue-900/30 active:scale-[0.98] transition-all flex items-center justify-center gap-3"
            >
              <CheckCircle2 size={20} /> KONFIRMASI PERIODE
            </button>
          </div>
        </div>
      )}

      {/* Analitik Sheet */}
      {showFilter && (
        <div className="fixed inset-0 bg-[#001D3D]/40 z-[400] flex items-end justify-center backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setShowFilter(false)}>
          <div className="bg-white rounded-t-[3.5rem] w-full max-w-md p-10 space-y-10 animate-in slide-in-from-bottom duration-500 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-black text-3xl tracking-tighter text-[#001D3D]">Audit Filter</h3>
                <p className="text-[9px] text-gray-300 font-black uppercase tracking-[0.3em] mt-1">Custom Analytics Engine</p>
              </div>
              <button onClick={() => setShowFilter(false)} className="w-14 h-14 flex items-center justify-center bg-gray-50 rounded-2xl text-gray-400 hover:text-[#001D3D] transition-all active:scale-90"><X size={28} /></button>
            </div>

            <div className="space-y-4">
              <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.3em] ml-2">Transaction Status</p>
              <div className="flex flex-wrap gap-2.5">
                {['Semua Status', 'Lunas', 'Refund'].map(s => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-6 py-3 rounded-[1rem] text-[10px] font-black uppercase tracking-widest transition-all duration-300 border ${
                      statusFilter === s
                        ? 'bg-[#001D3D] border-[#001D3D] text-white shadow-xl shadow-blue-900/10'
                        : 'bg-gray-50 text-gray-400 border-transparent hover:border-gray-200'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.3em] ml-2">Payment Channels</p>
              <div className="grid grid-cols-2 gap-3">
                {['Semua Metode', 'Tunai', 'QRIS', 'Non-Tunai'].map(m => (
                  <button
                    key={m}
                    onClick={() => setMethodFilter(m)}
                    className={`flex items-center justify-between p-5 rounded-[1.5rem] border-2 transition-all duration-300 ${
                      methodFilter === m 
                        ? 'bg-blue-50/50 border-[#001D3D] text-[#001D3D]' 
                        : 'bg-white border-gray-100 text-gray-400'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-widest">{m}</span>
                    {methodFilter === m && <div className="w-2 h-2 rounded-full bg-[#001D3D]" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 space-y-4">
               <button
                onClick={() => setShowFilter(false)}
                className="w-full py-6 bg-[#001D3D] text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.3em] shadow-2xl shadow-blue-900/30 active:scale-[0.98] transition-all flex items-center justify-center gap-3"
              >
                <Sparkles size={20} /> GENERATE AUDIT REPORT
              </button>
              <p className="text-[9px] text-gray-300 text-center font-bold uppercase tracking-widest">Powered by Soto Bening POS Core v1.2</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function DetailRow({ icon, label, value }) {
  return (
    <div className="flex justify-between items-center py-5 border-b border-gray-50 last:border-0 group">
      <div className="flex items-center gap-4">
         <div className="text-gray-300 group-hover:text-[#001D3D] transition-colors duration-500 scale-110">{icon}</div>
         <span className="text-[10px] font-black text-gray-300 uppercase tracking-[0.2em]">{label}</span>
      </div>
      <span className="text-xs font-black text-gray-900 tracking-tight">{value}</span>
    </div>
  )
}
