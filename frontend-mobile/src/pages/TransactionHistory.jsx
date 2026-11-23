import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Search, Calendar, Filter, ChevronLeft, ChevronRight, Printer, Send, ReceiptText, X, ArrowLeft, User, RefreshCcw, CloudOff, RefreshCw } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'
import { getOfflineQueue, syncOfflineQueue } from '../utils/offlineQueue'
import ShareReceiptModal, { ThermalReceipt } from '../components/ShareReceiptModal'
import UIModal from '../components/UIModal'

export default function TransactionHistory({ onBack, hideHeader = false }) {
  const [transactions, setTransactions] = useState([])
  const [offlineList, setOfflineList] = useState(getOfflineQueue())
  const [isSyncingOffline, setIsSyncingOffline] = useState(false)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showPeriod, setShowPeriod] = useState(false)
  const [showFilter, setShowFilter] = useState(false)
  const [selectedTrx, setSelectedTrx] = useState(null)
  const [detailTab, setDetailTab] = useState('pesanan')
  const [showShareModal, setShowShareModal] = useState(false)
  const [modalConfig, setModalConfig] = useState(null)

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
    const handleQueue = (e) => {
      setOfflineList(e.detail?.queue || getOfflineQueue())
    }
    window.addEventListener('offline-queue-changed', handleQueue)
    return () => window.removeEventListener('offline-queue-changed', handleQueue)
  }, [])

  const fetchTransactions = async () => {
    setLoading(true)
    try {
      const res = await fetchWithAuth('/api/transactions')
      if (res.ok) {
        setTransactions(await res.json())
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
      // already today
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

  const handleRefund = () => {
    if (!selectedTrx) return
    setModalConfig({
      type: 'confirm',
      title: 'Konfirmasi Refund Transaksi',
      message: `Apakah Anda yakin ingin melakukan REFUND untuk transaksi ${selectedTrx.orderNo}? Stok produk akan dikembalikan secara otomatis.`,
      confirmText: 'Ya, Refund',
      cancelText: 'Batal',
      onConfirm: async () => {
        setModalConfig(null)
        try {
          const res = await fetchWithAuth(`/api/transactions/${selectedTrx.id_transaction}/refund`, { method: 'POST' })
          if (res.ok) {
            setModalConfig({
              type: 'info',
              title: 'Refund Berhasil',
              message: 'Transaksi berhasil di-refund dan stok telah dikembalikan.',
              confirmText: 'Selesai',
              onConfirm: () => {
                setModalConfig(null)
                fetchTransactions()
                setSelectedTrx(null)
              }
            })
          } else {
            const err = await res.json().catch(() => ({}))
            setModalConfig({
              type: 'danger',
              title: 'Gagal Refund',
              message: err.error || 'Terjadi kesalahan saat memproses refund transaksi.',
              confirmText: 'Tutup',
              onConfirm: () => setModalConfig(null)
            })
          }
        } catch (e) {
          setModalConfig({
            type: 'danger',
            title: 'Kesalahan Jaringan',
            message: 'Gagal menghubungi server untuk memproses refund.',
            confirmText: 'Tutup',
            onConfirm: () => setModalConfig(null)
          })
        }
      },
      onCancel: () => setModalConfig(null)
    })
  }

  // ─── Detail View ───
  if (selectedTrx) {
    const receiptTransaction = {
      ...selectedTrx,
      total: selectedTrx.totalAmount || 0,
      method: selectedTrx.paymentType || 'CASH',
      received: selectedTrx.totalAmount || 0,
      change: 0,
      cashierName: (!selectedTrx.cashierName || selectedTrx.cashierName === '-') ? 'Owner' : selectedTrx.cashierName,
      timestamp: new Date(selectedTrx.createdAt).toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit'
      })
    }

    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans">
        {createPortal(
          <div className="print-only">
            <ThermalReceipt transaction={receiptTransaction} className="print-only" />
          </div>,
          document.body
        )}
        {/* Header */}
        <header className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-100 shrink-0">
          <button onClick={() => setSelectedTrx(null)} className="p-1.5 hover:bg-gray-100 rounded-full transition-colors -ml-1.5">
            <ArrowLeft size={22} strokeWidth={2.5} />
          </button>
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <ReceiptText size={20} className="text-gray-500 shrink-0" />
            <div className="min-w-0">
              <p className="font-black text-sm truncate">{selectedTrx.orderNo || `TRX-${selectedTrx.id_transaction}`}</p>
              <p className="text-[10px] text-gray-400">
                {new Date(selectedTrx.createdAt).toLocaleString('id-ID', { day:'2-digit', month:'short', year:'2-digit', hour:'2-digit', minute:'2-digit'})}
              </p>
            </div>
          </div>
        </header>

        {/* Amount + Status */}
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <p className="text-2xl font-black">Rp{selectedTrx.totalAmount.toLocaleString('id-ID')}</p>
            <span className={`text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-wider ${
              selectedTrx.status === 'refund' ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'
            }`}>
              {selectedTrx.status === 'refund' ? 'Refund' : 'Lunas'}
            </span>
          </div>
        </div>

        {/* Order meta */}
        <div className="px-5 py-3 border-b border-dashed border-gray-200 space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400 font-medium">Judul Order</span>
            <span className="font-bold">{selectedTrx.orderNo || '-'}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-400 font-medium">Metode Pembayaran</span>
            <span className="font-bold">{selectedTrx.paymentType}</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 shrink-0">
          {['Pesanan', 'Pelanggan', 'Detail'].map(tab => (
            <button
              key={tab}
              onClick={() => setDetailTab(tab.toLowerCase())}
              className={`flex-1 py-3 text-sm font-bold border-b-2 transition-all ${
                detailTab === tab.toLowerCase()
                  ? 'border-[#001D3D] text-[#001D3D]'
                  : 'border-transparent text-gray-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-5">
          {detailTab === 'pesanan' && (
            <div>
              <div className="bg-gray-50 rounded-xl p-4 mb-4">
                <p className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wider">{selectedTrx.orderType || 'Makan di tempat'}</p>
                {(selectedTrx.items || []).map((item, i) => (
                  <div key={i} className="py-1.5 border-b border-gray-100 last:border-0">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-700">{item.quantity} {item.menuName}</span>
                      <span className="font-bold">Rp{(item.price * item.quantity).toLocaleString('id-ID')}</span>
                    </div>
                    {item.notes && <p className="text-[11px] text-gray-400 italic pl-3 mt-0.5">* {item.notes}</p>}
                  </div>
                ))}
                <div className="border-t border-gray-200 mt-3 pt-3 flex justify-between text-sm">
                  <span className="font-bold text-gray-500">Subtotal</span>
                  <span className="font-black">Rp{selectedTrx.totalAmount.toLocaleString('id-ID')}</span>
                </div>
              </div>

              <div className="flex justify-between items-center px-1 mb-6">
                <span className="text-lg font-black">Total</span>
                <span className="text-lg font-black">Rp{selectedTrx.totalAmount.toLocaleString('id-ID')}</span>
              </div>

              <div className="flex gap-3 mb-4">
                <button
                  onClick={() => window.print()}
                  className="flex-1 py-3.5 border-2 border-gray-200 rounded-xl font-bold text-sm text-gray-700 hover:bg-gray-50 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Printer size={18} />
                  Cetak
                </button>
                <button 
                  onClick={() => setShowShareModal(true)}
                  className="flex-1 py-3.5 border-2 border-gray-200 rounded-xl font-bold text-sm text-gray-700 hover:bg-gray-50 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Send size={18} />
                  Kirim
                </button>
              </div>

              {selectedTrx.status !== 'refund' && (
                <button 
                  onClick={handleRefund}
                  className="w-full text-center text-red-500 font-bold text-sm py-2 hover:text-red-600 transition-colors flex items-center justify-center gap-2"
                >
                  <RefreshCcw size={14} />
                  Refund Transaksi
                </button>
              )}
              
              {showShareModal && (
                <ShareReceiptModal 
                  transaction={{
                    ...selectedTrx,
                    total: selectedTrx.totalAmount,
                    method: selectedTrx.paymentType,
                    received: selectedTrx.totalAmount,
                    change: 0,
                    timestamp: new Date(selectedTrx.createdAt).toLocaleString('id-ID')
                  }}
                  onClose={() => setShowShareModal(false)}
                />
              )}
            </div>
          )}

          {detailTab === 'pelanggan' && (
            <div className="py-6 px-1">
              {selectedTrx.customerName ? (
                <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-12 h-12 rounded-full bg-[#001D3D]/10 flex items-center justify-center">
                      <User className="text-[#001D3D]" size={24} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Nama Pelanggan</p>
                      <p className="font-black text-lg text-gray-900">{selectedTrx.customerName}</p>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 font-medium italic">Data berasal dari pesanan online</p>
                </div>
              ) : (
                <div className="text-center text-gray-400 py-12">
                  <p className="text-sm">Tidak ada data pelanggan</p>
                </div>
              )}
            </div>
          )}

          {detailTab === 'detail' && (
            <div className="space-y-3">
              <DetailRow label="ID Transaksi" value={selectedTrx.id_transaction} />
              <DetailRow label="No. Order" value={selectedTrx.orderNo || '-'} />
              <DetailRow label="Kasir" value={(!selectedTrx.cashierName || selectedTrx.cashierName === '-') ? 'Owner' : selectedTrx.cashierName} />
              <DetailRow label="Tipe Order" value={selectedTrx.orderType} />
              <DetailRow label="Pembayaran" value={selectedTrx.paymentType} />
              <DetailRow label="Total" value={`Rp${selectedTrx.totalAmount.toLocaleString('id-ID')}`} />
              <DetailRow label="Waktu" value={new Date(selectedTrx.createdAt).toLocaleString('id-ID')} />
            </div>
          )}
        </div>
        {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
      </div>
    )
  }

  // ─── Main List View ───
  return (
    <div className="flex flex-col h-full w-full bg-gray-50 text-gray-900 font-sans">
      {/* Header */}
      {!hideHeader && (
        <header className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-200/60 shrink-0">
          <button onClick={onBack} className="p-1.5 hover:bg-gray-100 rounded-full transition-colors -ml-1.5">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-base tracking-tight">Transaksi</h1>
        </header>
      )}

      {/* Search */}
      <div className="px-4 pt-3 pb-2 bg-white">
        <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 gap-2">
          <input
            type="text"
            placeholder="Cari Transaksi.."
            className="flex-1 bg-transparent text-sm outline-none placeholder-gray-400"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          <Search size={20} className="text-gray-400 shrink-0" />
        </div>
      </div>

      {/* Offline Transactions Banner */}
      {offlineList.length > 0 && (
        <div className="mx-4 mt-3 mb-2 p-3.5 bg-amber-50 border border-amber-200/90 rounded-2xl flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <CloudOff size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-amber-900 leading-tight">
                {offlineList.length} Transaksi Offline Menunggu Sinkronisasi
              </p>
              <p className="text-[11px] text-amber-700/80 truncate">Tersimpan aman di perangkat lokal</p>
            </div>
          </div>
          <button
            onClick={async () => {
              setIsSyncingOffline(true)
              try {
                const res = await syncOfflineQueue(fetchWithAuth)
                setOfflineList(getOfflineQueue())
                if (res.syncedCount > 0) {
                  fetchTransactions()
                }
              } finally {
                setIsSyncingOffline(false)
              }
            }}
            disabled={isSyncingOffline}
            className="px-3 py-2 bg-[#001D3D] hover:bg-[#002d5e] active:scale-95 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 shadow-sm disabled:opacity-50 transition-all"
          >
            <RefreshCw size={13} className={isSyncingOffline ? 'animate-spin' : ''} />
            <span>{isSyncingOffline ? 'Sinkron...' : 'Sinkronkan'}</span>
          </button>
        </div>
      )}

      {/* Transactions List */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-20">
        {loading ? (
          <div className="text-center py-12 text-gray-400 text-sm">Memuat transaksi...</div>
        ) : Object.keys(grouped).length === 0 ? (
          <div className="text-center py-12 text-gray-400 text-sm">Tidak ada transaksi ditemukan</div>
        ) : (
          Object.entries(grouped).map(([dateLabel, data]) => (
            <div key={dateLabel} className="mt-4">
              {/* Date header */}
              <div className="flex justify-between items-baseline mb-2">
                <p className="text-xs font-black text-gray-600">{dateLabel}</p>
                <div className="text-right">
                  <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Uang Diterima</p>
                  <p className="text-sm font-black text-gray-900">Rp{data.total.toLocaleString('id-ID')}</p>
                </div>
              </div>

              {/* Transaction cards */}
              <div className="space-y-2.5">
                {data.transactions.map(t => (
                  <button
                    key={t.id_transaction}
                    onClick={() => { setSelectedTrx(t); setDetailTab('pesanan'); }}
                    className="w-full bg-white rounded-xl border border-gray-100 p-4 text-left hover:shadow-md transition-all active:scale-[0.99]"
                  >
                    <div className="flex items-start justify-between mb-1">
                      <p className="font-black text-base">Rp{t.totalAmount.toLocaleString('id-ID')}</p>
                      <span className={`text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider ${
                        t.status === 'refund' ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'
                      }`}>
                        {t.status === 'refund' ? 'Refund' : 'Lunas'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-400">
                      <ReceiptText size={16} className="text-gray-300" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-gray-500">{formatTime(t.createdAt)}</p>
                        <p className="text-[11px] text-gray-400 truncate">{t.orderNo || `TRX-${t.id_transaction}`}</p>
                      </div>
                      <span className="text-xs font-bold text-gray-400">{t.cashierName || 'A001'}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Bottom toolbar */}
      <div className="shrink-0 flex border-t border-gray-200/60 bg-white safe-bottom">
        <button
          onClick={() => setShowPeriod(true)}
          className="flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <Calendar size={18} />
          Periode
        </button>
        <div className="w-px bg-gray-100" />
        <button
          onClick={() => setShowFilter(true)}
          className="flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <Filter size={18} />
          Filter
        </button>
      </div>

      {/* ─── Period Bottom Sheet ─── */}
      {showPeriod && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-sm animate-in fade-in" onClick={() => setShowPeriod(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom sm:zoom-in-95" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base">Periode</h3>
              <button onClick={() => setShowPeriod(false)} className="p-1 text-gray-400 hover:text-gray-600"><X size={22} /></button>
            </div>

            <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 gap-2">
              <span className="flex-1 text-sm text-gray-600">
                {startDate.toLocaleDateString('id-ID', {day:'numeric', month:'short'})} - {endDate.toLocaleDateString('id-ID', {day:'numeric', month:'short', year:'numeric'})}
              </span>
              <Calendar size={18} className="text-gray-400" />
            </div>

            <div className="flex gap-2 flex-wrap">
              {['Hari ini', '7 hari terakhir', '30 hari terakhir'].map(label => (
                <button
                  key={label}
                  onClick={() => setQuickPeriod(label)}
                  className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
                    periodLabel === label
                      ? 'bg-[#001D3D] text-white'
                      : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowPeriod(false)}
              className="w-full py-4 bg-[#001D3D] text-white rounded-2xl font-black text-sm tracking-wider active:scale-[0.98] transition-all"
            >
              SIMPAN
            </button>
          </div>
        </div>
      )}

      {/* ─── Filter Bottom Sheet ─── */}
      {showFilter && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-sm animate-in fade-in" onClick={() => setShowFilter(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md p-6 space-y-5 shadow-2xl animate-in slide-in-from-bottom sm:zoom-in-95" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base">Filter</h3>
              <button onClick={() => setShowFilter(false)} className="p-1 text-gray-400 hover:text-gray-600"><X size={22} /></button>
            </div>

            {/* Status */}
            <div>
              <p className="font-black text-sm mb-2.5">Status</p>
              <div className="flex gap-2 flex-wrap">
                {['Semua Status', 'Lunas', 'Refund', 'Batal'].map(s => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
                      statusFilter === s
                        ? 'bg-[#001D3D] text-white'
                        : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-400'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Method */}
            <div>
              <p className="font-black text-sm mb-2.5">Metode Pembayaran</p>
              <div className="space-y-2">
                {['Semua Metode', 'Tunai', 'QRIS', 'Non-Tunai'].map(m => (
                  <label key={m} className="flex items-center gap-3 cursor-pointer">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                      methodFilter === m ? 'border-[#001D3D] bg-[#001D3D]' : 'border-gray-300'
                    }`}>
                      {methodFilter === m && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                    <span className="text-sm font-medium text-gray-700">{m}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              onClick={() => setShowFilter(false)}
              className="w-full py-4 bg-[#001D3D] text-white rounded-2xl font-black text-sm tracking-wider active:scale-[0.98] transition-all"
            >
              SIMPAN
            </button>
          </div>
        </div>
      )}

      {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
    </div>
  )
}

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-gray-50">
      <span className="text-sm text-gray-400 font-medium">{label}</span>
      <span className="text-sm font-bold text-gray-800">{value}</span>
    </div>
  )
}
