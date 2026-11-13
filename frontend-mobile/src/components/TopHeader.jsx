import { useState, useEffect, useRef } from 'react'
import { Menu, ReceiptText, ShoppingBag, Bell, X, RefreshCw, CloudOff, CheckCircle2 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { fetchWithAuth } from '../utils/api'
import { getOfflineQueue } from '../utils/offlineQueue'

export default function TopHeader({ 
  title = 'Soto Bening', 
  onMenuClick, 
  onCartClick, 
  cartCount = 0, 
  onlineOrderCount = 0, 
  onOnlineOrdersClick,
  openBillCount = 0,
  onOpenBillClick,
  offlineCount = 0,
  onSyncOffline
}) {
  const [showLog, setShowLog] = useState(false)
  const [showOfflineModal, setShowOfflineModal] = useState(false)
  const [isSyncingOffline, setIsSyncingOffline] = useState(false)
  const [offlineItems, setOfflineItems] = useState([])
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(false)
  const dropdownRef = useRef(null)

  const fetchAlerts = async () => {
    setLoading(true)
    try {
      const res = await fetchWithAuth('/api/alerts/history')
      if (res.ok) {
        const data = await res.json()
        setAlerts(data)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (showLog) {
      fetchAlerts()
    }
  }, [showLog])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowLog(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header className="sticky top-0 z-50 shrink-0 bg-white/80 backdrop-blur-xl border-b border-gray-200/60 shadow-[0_2px_15px_rgba(0,0,0,0.03)] pt-[env(safe-area-inset-top,0px)]">
      <div className="h-14 sm:h-16 px-3 sm:px-4 flex items-center justify-between">
        <div className="flex items-center gap-1.5 sm:gap-2 text-gray-800 min-w-0">
          <button
            onClick={onMenuClick}
            className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 active:bg-gray-200 rounded-xl transition-colors shrink-0 text-gray-700"
            aria-label="Buka Menu"
          >
            <Menu size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-base sm:text-lg tracking-tight text-[#001D3D] truncate max-w-[170px] sm:max-w-xs md:max-w-none py-1 leading-normal select-none">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Offline Queue Badge */}
          {offlineCount > 0 && (
            <button
              onClick={() => {
                setOfflineItems(getOfflineQueue())
                setShowOfflineModal(true)
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 active:scale-95 transition-all text-xs font-black shadow-sm shrink-0"
              title={`${offlineCount} transaksi offline menunggu sinkronisasi`}
            >
              <CloudOff size={15} className="text-amber-600 animate-pulse shrink-0" />
              <span>{offlineCount} Offline</span>
            </button>
          )}

          {/* Notification Log */}
          <div className="relative flex items-center" ref={dropdownRef}>
            <button
              onClick={() => setShowLog(!showLog)}
              className="relative w-10 h-10 flex items-center justify-center hover:bg-gray-100 active:bg-gray-200 rounded-xl transition-colors text-gray-700"
              aria-label="Log Notifikasi"
            >
              <Bell size={20} strokeWidth={2} />
            </button>
            
            {showLog && (
              <div className="absolute top-full right-0 mt-2 w-[calc(100vw-24px)] sm:w-80 max-w-sm bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-gray-100 overflow-hidden z-[100] animate-in slide-in-from-top-2">
                <div className="flex justify-between items-center px-4 py-3 bg-gray-50 border-b border-gray-100">
                  <h3 className="font-bold text-gray-800 text-sm">Log Aktifitas & Peringatan</h3>
                  <div className="flex gap-2">
                    <button onClick={fetchAlerts} className="p-1 text-gray-500 hover:text-emerald-600 rounded">
                      <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button onClick={() => setShowLog(false)} className="p-1 text-gray-500 hover:text-red-600 rounded">
                      <X size={16} />
                    </button>
                  </div>
                </div>
                <div className="max-h-[60vh] overflow-y-auto no-scrollbar">
                  {loading && alerts.length === 0 ? (
                    <div className="p-6 text-center text-gray-400 text-xs">Memuat log...</div>
                  ) : alerts.length === 0 ? (
                    <div className="p-6 text-center text-gray-400 text-xs">Belum ada aktifitas.</div>
                  ) : (
                    <div className="divide-y divide-gray-50">
                      {alerts.map(alert => (
                        <div key={alert.id_stock_alert} className="p-3 hover:bg-gray-50 transition-colors">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              {(() => {
                                const isRestock = alert.channel.startsWith('RESTOCK')
                                const channelLabel = isRestock ? 'RESTOCK' : 'STOK MENIPIS'
                                const badgeColor = isRestock ? 'bg-teal-100 text-teal-700' : 'bg-rose-100 text-rose-700'
                                return (
                                  <>
                                    <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider mb-1 ${badgeColor}`}>
                                      {channelLabel}
                                    </span>
                                    <p className="text-sm font-bold text-gray-800 leading-tight">
                                      {alert.menu?.name || 'Produk'}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                      {isRestock
                                        ? <>Stok diperbarui menjadi: <span className="font-bold text-teal-600">{alert.triggeredStock}</span></>
                                        : <>Sisa stok memicu peringatan: <span className="font-bold text-red-500">{alert.triggeredStock}</span></>}
                                    </p>
                                  </>
                                )
                              })()}
                            </div>
                            <span className="text-[10px] text-gray-400 whitespace-nowrap">
                              {new Date(alert.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Online Orders */}
          <button
            onClick={onOnlineOrdersClick}
            className="relative w-10 h-10 flex items-center justify-center hover:bg-gray-100 active:bg-gray-200 rounded-xl transition-colors text-gray-700"
            aria-label={`Pesanan Online (${onlineOrderCount})`}
          >
            <ShoppingBag size={20} strokeWidth={2} />
            {onlineOrderCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-red-500 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-black text-white px-1 animate-pulse shadow-sm">
                {onlineOrderCount > 99 ? '99+' : onlineOrderCount}
              </span>
            )}
          </button>

          {/* Open Bill (Bayar Nanti) */}
          <button
            onClick={onOpenBillClick}
            className="relative w-10 h-10 flex items-center justify-center hover:bg-gray-100 active:bg-gray-200 rounded-xl transition-colors text-gray-700"
            aria-label={`Open Bill (${openBillCount} tagihan)`}
            title={`Open Bill / Bayar Nanti (${openBillCount} tagihan gantung)`}
          >
            <ReceiptText size={20} strokeWidth={2} />
            {openBillCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-amber-500 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-black text-white px-1 shadow-sm">
                {openBillCount > 99 ? '99+' : openBillCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Offline Queue Modal */}
      {showOfflineModal && createPortal(
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <CloudOff size={20} />
                </div>
                <div>
                  <h3 className="font-black text-base text-gray-900 leading-tight">Antrean Transaksi Offline</h3>
                  <p className="text-xs text-gray-500">{offlineItems.length} transaksi disimpan di memori lokal</p>
                </div>
              </div>
              <button
                onClick={() => setShowOfflineModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="my-4 max-h-[45vh] overflow-y-auto no-scrollbar space-y-2.5">
              {offlineItems.length === 0 ? (
                <div className="py-8 text-center text-gray-400 text-xs">
                  Semua transaksi telah tersinkronisasi.
                </div>
              ) : (
                offlineItems.map((item, idx) => (
                  <div key={item.tempId || idx} className="p-3 bg-gray-50 rounded-2xl border border-gray-100 text-left">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-black text-xs text-[#001D3D]">{item.orderNo}</span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {item.method}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-gray-600">
                      <span>{item.customerName || 'Umum'}</span>
                      <span className="font-bold text-gray-900">Rp{Number(item.totalAmount || 0).toLocaleString('id-ID')}</span>
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">{item.timestamp}</p>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2 pt-2 border-t border-gray-100">
              <button
                onClick={() => setShowOfflineModal(false)}
                className="flex-1 py-3 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                Tutup
              </button>
              {offlineItems.length > 0 && onSyncOffline && (
                <button
                  onClick={async () => {
                    setShowOfflineModal(false)
                    setIsSyncingOffline(true)
                    try {
                      await onSyncOffline()
                      setOfflineItems(getOfflineQueue())
                    } finally {
                      setIsSyncingOffline(false)
                    }
                  }}
                  disabled={isSyncingOffline}
                  className="flex-1 py-3 bg-[#001D3D] hover:bg-[#002d5e] active:scale-95 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <RefreshCw size={14} className={isSyncingOffline ? 'animate-spin' : ''} />
                  <span>{isSyncingOffline ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </header>
  )
}
