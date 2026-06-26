import { useState, useEffect, useRef } from 'react'
import { Menu, ReceiptText, ShoppingBag, Bell, X, RefreshCw } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'

export default function TopHeader({ title = 'Soto Bening', onMenuClick, onCartClick, cartCount = 0, onlineOrderCount = 0, onOnlineOrdersClick }) {
  const [showLog, setShowLog] = useState(false)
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
    <header className="flex justify-between items-center px-4 py-3 bg-white/70 backdrop-blur-xl border-b border-white/50 shadow-[0_4px_30px_rgba(0,0,0,0.03)] shrink-0 sticky top-0 z-50 safe-top">
      <div className="flex items-center gap-1 text-gray-800">
        <button
          onClick={onMenuClick}
          className="p-2 hover:bg-gray-100 active:bg-gray-200 rounded-lg transition-colors"
          aria-label="Buka Menu"
        >
          <Menu size={22} strokeWidth={2.5} />
        </button>
        <h1 className="font-black text-lg tracking-tight text-[#001D3D] ml-1">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-1">
        {/* Notification Log */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setShowLog(!showLog)}
            className="relative p-2 hover:bg-gray-100 active:bg-gray-200 rounded-lg transition-colors"
            aria-label="Log Notifikasi"
          >
            <Bell size={20} strokeWidth={2} />
          </button>
          
          {showLog && (
            <div className="absolute top-full right-0 mt-2 w-80 bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-gray-100 overflow-hidden z-[100] animate-in slide-in-from-top-2">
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
          className="relative p-2 hover:bg-gray-100 active:bg-gray-200 rounded-lg transition-colors"
          aria-label={`Pesanan Online (${onlineOrderCount})`}
        >
          <ShoppingBag size={20} strokeWidth={2} />
          {onlineOrderCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-black text-white px-1 animate-pulse">
              {onlineOrderCount > 99 ? '99+' : onlineOrderCount}
            </span>
          )}
        </button>

        {/* Cart */}
        <button
          onClick={onCartClick}
          className="relative p-2 hover:bg-gray-100 active:bg-gray-200 rounded-lg transition-colors"
          aria-label={`Keranjang (${cartCount} item)`}
        >
          <ReceiptText size={22} strokeWidth={2} />
          {cartCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-yellow-400 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-black text-black px-1">
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}
