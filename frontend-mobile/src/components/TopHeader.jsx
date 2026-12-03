import { useState, useEffect, useRef } from 'react'
import { Menu, ReceiptText, ShoppingBag, Bell, X, RefreshCw, CloudOff, CheckCircle2, AlertTriangle, GitMerge, Database } from 'lucide-react'
import { createPortal } from 'react-dom'
import { fetchWithAuth } from '../utils/api'
import { getOfflineQueue, getOfflineConflicts } from '../utils/offlineQueue'

const OP_TYPE_META = {
  CREATE_TRANSACTION: { label: 'TRANSAKSI', badge: 'bg-blue-100 text-blue-800' },
  CREATE_OPEN_BILL: { label: 'BUAT OPEN BILL', badge: 'bg-amber-100 text-amber-800' },
  UPDATE_OPEN_BILL: { label: 'UBAH OPEN BILL', badge: 'bg-indigo-100 text-indigo-800' },
  PAY_OPEN_BILL: { label: 'LUNASI OPEN BILL', badge: 'bg-emerald-100 text-emerald-800' },
  CANCEL_OPEN_BILL: { label: 'BATAL OPEN BILL', badge: 'bg-rose-100 text-rose-800' },
}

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
  conflictCount = 0,
  isOnline = true,
  onSyncOffline,
  onResolveConflict
}) {
  const [showLog, setShowLog] = useState(false)
  const [showOfflineModal, setShowOfflineModal] = useState(false)
  const [offlineModalTab, setOfflineModalTab] = useState('queue') // 'queue' | 'conflicts'
  const [isSyncingOffline, setIsSyncingOffline] = useState(false)
  const [resolvingId, setResolvingId] = useState(null)
  const [offlineItems, setOfflineItems] = useState([])
  const [conflictItems, setConflictItems] = useState([])
  const [alerts, setAlerts] = useState([])
  const [pendingOrders, setPendingOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const dropdownRef = useRef(null)

  const fetchAlerts = async () => {
    setLoading(true)
    try {
      const [alertsRes, ordersRes] = await Promise.all([
        fetchWithAuth('/api/alerts/history'),
        fetchWithAuth('/api/online-orders/pending')
      ])
      if (alertsRes.ok) {
        const data = await alertsRes.json()
        setAlerts(Array.isArray(data) ? data.slice(0, 15) : [])
      }
      if (ordersRes.ok) {
        const oData = await ordersRes.json()
        setPendingOrders(Array.isArray(oData) ? oData : [])
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAlerts()
  }, [])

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
          {/* Offline Queue & Conflict Badge */}
          {(offlineCount > 0 || conflictCount > 0 || !isOnline) && (
            <button
              onClick={() => {
                setOfflineItems(getOfflineQueue())
                setConflictItems(getOfflineConflicts())
                setOfflineModalTab(conflictCount > 0 ? 'conflicts' : 'queue')
                setShowOfflineModal(true)
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border active:scale-95 transition-all text-xs font-black shadow-sm shrink-0 ${
                conflictCount > 0
                  ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                  : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
              }`}
              title={
                conflictCount > 0
                  ? `${conflictCount} konflik sinkronisasi perlu diselesaikan`
                  : offlineCount > 0
                    ? `${offlineCount} operasi offline di IndexedDB menunggu sinkronisasi`
                    : 'Perangkat sedang offline (Mode Offline-First IndexedDB aktif)'
              }
            >
              {conflictCount > 0 ? (
                <AlertTriangle size={15} className="text-rose-600 animate-pulse shrink-0" />
              ) : (
                <CloudOff size={15} className="text-amber-600 animate-pulse shrink-0" />
              )}
              <span>
                {conflictCount > 0
                  ? `${conflictCount} Konflik`
                  : offlineCount > 0
                    ? `${offlineCount} Offline`
                    : 'Offline'}
              </span>
            </button>
          )}

          {/* Notification Log */}
          <div className="relative flex items-center" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setShowLog(!showLog)}
              className={`relative w-10 h-10 flex items-center justify-center rounded-xl transition-colors ${
                showLog ? 'bg-blue-50 text-[#001D3D]' : 'hover:bg-gray-100 active:bg-gray-200 text-gray-700'
              }`}
              aria-label="Log Notifikasi"
            >
              <Bell size={20} strokeWidth={2} />
              {(pendingOrders.length > 0 || alerts.length > 0 || onlineOrderCount > 0) && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
              )}
            </button>
            
            {showLog && (
              <div className="fixed top-16 left-3 right-3 sm:left-auto sm:right-4 sm:w-96 bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.15)] border border-gray-100 overflow-hidden z-[120] animate-in slide-in-from-top-2">
                <div className="flex justify-between items-center px-4 py-3 bg-gray-50 border-b border-gray-100">
                  <div>
                    <h3 className="font-bold text-gray-800 text-sm">Notifikasi Sistem</h3>
                    <p className="text-[11px] text-gray-500">
                      {pendingOrders.length} pesanan online • {alerts.length} peringatan stok
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={fetchAlerts} disabled={loading} className="p-1.5 text-gray-500 hover:text-[#001D3D] hover:bg-white rounded-lg transition-colors">
                      <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button type="button" onClick={() => setShowLog(false)} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-white rounded-lg transition-colors">
                      <X size={16} />
                    </button>
                  </div>
                </div>
                <div className="max-h-[60vh] overflow-y-auto no-scrollbar divide-y divide-gray-100">
                  {loading && alerts.length === 0 && pendingOrders.length === 0 ? (
                    <div className="p-6 text-center text-gray-400 text-xs">Memuat notifikasi...</div>
                  ) : alerts.length === 0 && pendingOrders.length === 0 ? (
                    <div className="p-6 text-center">
                      <CheckCircle2 size={28} className="mx-auto text-emerald-500 mb-2 opacity-70" />
                      <p className="text-xs font-semibold text-gray-600">Tidak ada notifikasi baru</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">Pesanan online & peringatan stok akan muncul di sini.</p>
                    </div>
                  ) : (
                    <>
                      {pendingOrders.map(order => (
                        <button
                          key={`order-${order.id_transaction}`}
                          type="button"
                          onClick={() => {
                            setShowLog(false)
                            onOnlineOrdersClick?.()
                          }}
                          className="w-full text-left p-3.5 hover:bg-blue-50/50 transition-colors flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider mb-1 bg-blue-100 text-blue-700">
                              PESANAN ONLINE
                            </span>
                            <p className="text-sm font-bold text-gray-800 leading-tight truncate">
                              {order.customerName || 'Pelanggan'} ({order.orderNo || `#${order.id_transaction}`})
                            </p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              Total: <span className="font-bold text-[#001D3D]">Rp{Number(order.totalAmount || 0).toLocaleString('id-ID')}</span>
                            </p>
                          </div>
                          <span className="text-[10px] text-gray-400 whitespace-nowrap">
                            {new Date(order.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </button>
                      ))}

                      {alerts.map(alert => (
                        <div key={`alert-${alert.id_stock_alert}`} className="p-3.5 hover:bg-gray-50 transition-colors">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              {(() => {
                                const isRestock = (alert.channel || '').startsWith('RESTOCK')
                                const isOut = !isRestock && alert.triggeredStock <= 0
                                const channelLabel = isRestock ? 'RESTOCK' : (isOut ? 'STOK HABIS' : 'STOK MENIPIS')
                                const badgeColor = isRestock ? 'bg-teal-100 text-teal-700' : (isOut ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700')
                                return (
                                  <>
                                    <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider mb-1 ${badgeColor}`}>
                                      {channelLabel}
                                    </span>
                                    <p className="text-sm font-bold text-gray-800 leading-tight truncate">
                                      {alert.menu?.name || 'Produk'}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                      {isRestock
                                        ? <>Stok diperbarui menjadi: <span className="font-bold text-teal-600">{alert.triggeredStock}</span></>
                                        : <>Sisa stok: <span className="font-bold text-red-500">{alert.triggeredStock}</span> porsi</>}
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
                    </>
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

      {/* Offline Queue & Conflict Resolution Modal */}
      {showOfflineModal && createPortal(
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 flex flex-col max-h-[88vh]">
            <div className="flex items-center justify-between pb-3.5 border-b border-gray-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  conflictItems.length > 0 ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'
                }`}>
                  {conflictItems.length > 0 ? <GitMerge size={20} /> : <Database size={20} />}
                </div>
                <div>
                  <h3 className="font-black text-base text-gray-900 leading-tight">Mode Offline-First &amp; Sinkronisasi</h3>
                  <p className="text-[11px] text-gray-500 flex items-center gap-1.5">
                    <span>IndexedDB + Background Sync</span>
                    <span>•</span>
                    <span className={isOnline ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowOfflineModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Tabs: Antrean vs Konflik */}
            <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl mt-3 shrink-0">
              <button
                type="button"
                onClick={() => setOfflineModalTab('queue')}
                className={`py-2 px-3 rounded-lg text-xs font-black transition-all ${
                  offlineModalTab === 'queue'
                    ? 'bg-white text-[#001D3D] shadow-xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Antrean Sync ({offlineItems.length})
              </button>
              <button
                type="button"
                onClick={() => setOfflineModalTab('conflicts')}
                className={`py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                  offlineModalTab === 'conflicts'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <span>Resolusi Konflik</span>
                {conflictItems.length > 0 && (
                  <span className="bg-rose-600 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                    {conflictItems.length}
                  </span>
                )}
              </button>
            </div>

            <div className="my-3.5 flex-1 overflow-y-auto no-scrollbar space-y-2.5 min-h-[160px]">
              {offlineModalTab === 'queue' ? (
                offlineItems.length === 0 ? (
                  <div className="py-10 text-center text-gray-400 text-xs space-y-1.5">
                    <CheckCircle2 size={28} className="mx-auto text-emerald-500 opacity-70" />
                    <p className="font-bold text-gray-600">Semua operasi telah tersinkronisasi</p>
                    <p className="text-[11px]">Transaksi &amp; Open Bill yang dibuat saat offline akan tampil di sini.</p>
                  </div>
                ) : (
                  offlineItems.map((item, idx) => {
                    const meta = OP_TYPE_META[item.opType] || OP_TYPE_META.CREATE_TRANSACTION
                    const isConf = item.syncStatus === 'conflict'
                    return (
                      <div key={item.opId || item.tempId || idx} className={`p-3 rounded-2xl border text-left ${
                        isConf ? 'bg-rose-50/70 border-rose-200' : 'bg-gray-50 border-gray-100'
                      }`}>
                        <div className="flex justify-between items-center gap-2 mb-1">
                          <span className="font-black text-xs text-[#001D3D] truncate">{item.orderNo}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${meta.badge}`}>
                              {meta.label}
                            </span>
                            {isConf && (
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white">
                                KONFLIK
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs text-gray-600">
                          <span className="truncate pr-2">{item.customerName || 'Umum'}</span>
                          <span className="font-bold text-gray-900 shrink-0">
                            Rp{Number(item.totalAmount || 0).toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="flex justify-between items-center mt-1 text-[10px] text-gray-400">
                          <span>{item.timestamp}</span>
                          <span>{(item.items || []).length} menu</span>
                        </div>
                        {item.syncError && (
                          <p className="mt-1.5 text-[10px] text-rose-700 font-semibold bg-rose-100/70 px-2 py-1 rounded-lg">
                            {item.syncError}
                          </p>
                        )}
                      </div>
                    )
                  })
                )
              ) : (
                conflictItems.length === 0 ? (
                  <div className="py-10 text-center text-gray-400 text-xs space-y-1.5">
                    <CheckCircle2 size={28} className="mx-auto text-emerald-500 opacity-70" />
                    <p className="font-bold text-gray-600">Tidak ada konflik sinkronisasi</p>
                    <p className="text-[11px]">Jika Open Bill diubah atau dilunasi bersamaan di perangkat lain, opsi resolusi akan tampil di sini.</p>
                  </div>
                ) : (
                  conflictItems.map((conf) => {
                    const op = conf.localOperation || {}
                    const sb = conf.serverBill
                    const isBusy = resolvingId === conf.conflictId
                    const handleResolve = async (strategy) => {
                      if (!onResolveConflict) return
                      setResolvingId(conf.conflictId)
                      try {
                        await onResolveConflict(conf.conflictId, strategy)
                        setOfflineItems(getOfflineQueue())
                        setConflictItems(getOfflineConflicts())
                      } finally {
                        setResolvingId(null)
                      }
                    }

                    return (
                      <div key={conf.conflictId} className="p-3.5 bg-rose-50/50 border border-rose-200 rounded-2xl space-y-2.5 text-left">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="inline-block text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white mb-1">
                              {conf.code}
                            </span>
                            <p className="text-xs font-black text-gray-900 leading-snug">
                              {op.customerName || 'Open Bill'} ({op.orderNo})
                            </p>
                            <p className="text-[11px] text-rose-800 mt-0.5 leading-relaxed">{conf.message}</p>
                          </div>
                        </div>

                        {/* Side-by-side comparison: Local Offline vs Server */}
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="bg-white rounded-xl p-2.5 border border-amber-200">
                            <p className="text-[9px] font-black uppercase text-amber-700 mb-1">Versi Lokal (Offline)</p>
                            <p className="font-bold text-gray-900">Rp{Number(op.totalAmount || 0).toLocaleString('id-ID')}</p>
                            <p className="text-gray-500">{(op.items || []).length} item · {op.method || op.opType}</p>
                          </div>
                          <div className="bg-white rounded-xl p-2.5 border border-blue-200">
                            <p className="text-[9px] font-black uppercase text-blue-700 mb-1">Versi Server</p>
                            {sb ? (
                              <>
                                <p className="font-bold text-gray-900">Rp{Number(sb.totalAmount || 0).toLocaleString('id-ID')}</p>
                                <p className="text-gray-500">{(sb.items || []).length} item · {sb.status}</p>
                              </>
                            ) : (
                              <p className="text-gray-400 italic">Sudah dihapus di server</p>
                            )}
                          </div>
                        </div>

                        {/* Context-aware resolution buttons */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {conf.code === 'BILL_MODIFIED_CONFLICT' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy || !isOnline}
                                onClick={() => handleResolve('merge_items')}
                                className="flex-1 bg-[#001D3D] hover:bg-black text-white py-2 px-2.5 rounded-xl text-[11px] font-black disabled:opacity-50"
                              >
                                Gabungkan Item
                              </button>
                              <button
                                type="button"
                                disabled={isBusy || !isOnline}
                                onClick={() => handleResolve('client_wins')}
                                className="flex-1 bg-amber-600 hover:bg-amber-700 text-white py-2 px-2.5 rounded-xl text-[11px] font-black disabled:opacity-50"
                              >
                                Pakai Lokal
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleResolve('server_wins')}
                                className="w-full bg-white hover:bg-gray-100 border border-gray-300 text-gray-700 py-1.5 px-2.5 rounded-xl text-[11px] font-bold disabled:opacity-50"
                              >
                                Ikuti Server (Batalkan Edit Lokal)
                              </button>
                            </>
                          )}

                          {conf.code === 'BILL_AMOUNT_CHANGED' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy || !isOnline}
                                onClick={() => handleResolve('pay_server_amount')}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-2.5 rounded-xl text-[11px] font-black disabled:opacity-50"
                              >
                                Lunasi Nominal Server
                              </button>
                              <button
                                type="button"
                                disabled={isBusy || !isOnline}
                                onClick={() => handleResolve('create_new_transaction')}
                                className="flex-1 bg-[#001D3D] hover:bg-black text-white py-2 px-2.5 rounded-xl text-[11px] font-black disabled:opacity-50"
                              >
                                Catat Transaksi Baru
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleResolve('server_wins')}
                                className="w-full bg-white hover:bg-gray-100 border border-gray-300 text-gray-700 py-1.5 px-2.5 rounded-xl text-[11px] font-bold disabled:opacity-50"
                              >
                                Ikuti Server (Buang Antrean)
                              </button>
                            </>
                          )}

                          {conf.code === 'BILL_DELETED_ON_SERVER' && (
                            <>
                              {op.opType === 'PAY_OPEN_BILL' ? (
                                <button
                                  type="button"
                                  disabled={isBusy || !isOnline}
                                  onClick={() => handleResolve('create_new_transaction')}
                                  className="flex-1 bg-[#001D3D] hover:bg-black text-white py-2 px-2.5 rounded-xl text-[11px] font-black disabled:opacity-50"
                                >
                                  Simpan sbg Transaksi Baru
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy || !isOnline}
                                  onClick={() => handleResolve('recreate_bill')}
                                  className="flex-1 bg-[#001D3D] hover:bg-black text-white py-2 px-2.5 rounded-xl text-[11px] font-black disabled:opacity-50"
                                >
                                  Buat Ulang Open Bill
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleResolve('server_wins')}
                                className="flex-1 bg-white hover:bg-gray-100 border border-gray-300 text-gray-700 py-2 px-2.5 rounded-xl text-[11px] font-bold disabled:opacity-50"
                              >
                                Ikuti Server (Buang)
                              </button>
                            </>
                          )}

                          {!['BILL_MODIFIED_CONFLICT', 'BILL_AMOUNT_CHANGED', 'BILL_DELETED_ON_SERVER'].includes(conf.code) && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleResolve('server_wins')}
                                className="flex-1 bg-[#001D3D] hover:bg-black text-white py-2 px-2.5 rounded-xl text-[11px] font-black disabled:opacity-50"
                              >
                                Ikuti Server (Buang Antrean)
                              </button>
                              {op.opType === 'PAY_OPEN_BILL' && (
                                <button
                                  type="button"
                                  disabled={isBusy || !isOnline}
                                  onClick={() => handleResolve('create_new_transaction')}
                                  className="flex-1 bg-amber-600 hover:bg-amber-700 text-white py-2 px-2.5 rounded-xl text-[11px] font-black disabled:opacity-50"
                                >
                                  Catat Transaksi Terpisah
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })
                )
              )}
            </div>

            <div className="flex gap-2 pt-2.5 border-t border-gray-100 shrink-0">
              <button
                onClick={() => setShowOfflineModal(false)}
                className="flex-1 py-3 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                Tutup
              </button>
              {offlineItems.some(i => i.syncStatus !== 'conflict') && onSyncOffline && (
                <button
                  onClick={async () => {
                    setIsSyncingOffline(true)
                    try {
                      await onSyncOffline()
                      setOfflineItems(getOfflineQueue())
                      setConflictItems(getOfflineConflicts())
                      if (getOfflineConflicts().length > 0) {
                        setOfflineModalTab('conflicts')
                      }
                    } finally {
                      setIsSyncingOffline(false)
                    }
                  }}
                  disabled={isSyncingOffline || !isOnline}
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
