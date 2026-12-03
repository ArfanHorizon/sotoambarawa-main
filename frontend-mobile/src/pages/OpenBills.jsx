import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { 
  ChevronLeft, 
  ReceiptText, 
  Clock, 
  User, 
  UtensilsCrossed, 
  Plus, 
  Trash2, 
  Edit3, 
  CheckCircle2, 
  Printer, 
  Search, 
  AlertCircle, 
  Share2, 
  X, 
  ShoppingBag,
  RefreshCw,
  CloudOff,
  AlertTriangle
} from 'lucide-react'
import UIModal from '../components/UIModal'

export default function OpenBills({ 
  openBills = [], 
  onBack, 
  onPayBill, 
  onEditBill, 
  onCancelBill, 
  onSaveCurrentCartAsOpenBill,
  cartItems = [],
  cartTotal = 0,
  onRefresh,
  isOnline = true,
  conflictCount = 0,
  onSyncOffline
}) {
  const [search, setSearch] = useState('')
  const [selectedBillForPrint, setSelectedBillForPrint] = useState(null)
  const [billToCancel, setBillToCancel] = useState(null)
  const [filterType, setFilterType] = useState('all') // 'all', 'dine-in', 'takeaway'

  const filteredBills = openBills.filter(bill => {
    const q = search.toLowerCase()
    const matchesSearch = 
      (bill.customerName && bill.customerName.toLowerCase().includes(q)) ||
      (bill.orderNo && bill.orderNo.toLowerCase().includes(q)) ||
      (bill.notes && bill.notes.toLowerCase().includes(q)) ||
      (bill.items && bill.items.some(i => (i.menuName || i.name || '').toLowerCase().includes(q)))

    if (!matchesSearch) return false

    if (filterType === 'dine-in') {
      return (bill.orderType || '').toLowerCase().includes('tempat') || (bill.orderType || '').toLowerCase().includes('dine')
    }
    if (filterType === 'takeaway') {
      return (bill.orderType || '').toLowerCase().includes('pulang') || (bill.orderType || '').toLowerCase().includes('takeaway')
    }
    return true
  })

  const formatTime = (dateStr) => {
    if (!dateStr) return '-'
    const d = new Date(dateStr)
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
  }

  const getDurationMinutes = (dateStr) => {
    if (!dateStr) return ''
    const diff = Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / 60000)
    if (diff < 1) return 'Baru saja'
    if (diff < 60) return `${diff} mnt lalu`
    const hours = Math.floor(diff / 60)
    const mins = diff % 60
    return `${hours}j ${mins}m lalu`
  }

  return (
    <div className="flex flex-col h-full w-full bg-[#f6f7f9] text-gray-900 font-sans">
      {/* Compact Sub-bar (menghindari double header dengan TopHeader) */}
      <div className="shrink-0 bg-white border-b border-gray-200/70 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button 
            onClick={onBack} 
            className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-lg transition-colors text-gray-600 shrink-0" 
            aria-label="Kembali"
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-gray-900">Tagihan Aktif</span>
              <span className="text-[11px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md tabular-nums">
                {openBills.length}
              </span>
            </div>
            <p className="text-[11px] text-gray-400 truncate">
              Khusus Makan di Tempat (Dine-In) · Take Away bayar di muka
            </p>
          </div>
        </div>

        {onRefresh && (
          <button 
            onClick={onRefresh} 
            className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg border border-gray-200 transition-colors shrink-0"
            title="Perbarui Data"
          >
            <RefreshCw size={15} />
          </button>
        )}
      </div>

      {/* Main Scrollable Area */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5 pb-24">
        <div className="max-w-4xl mx-auto w-full space-y-3.5">
          {/* Offline / Local Sync Status Banner */}
          {(!isOnline || openBills.some(b => b.isOfflineCreated || b.isOfflineModified) || conflictCount > 0) && (
            <div className={`rounded-xl p-3 border flex items-center justify-between gap-3 ${
              conflictCount > 0
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}>
              <div className="flex items-center gap-2.5 min-w-0">
                {conflictCount > 0 ? (
                  <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                ) : (
                  <CloudOff size={18} className="text-amber-600 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-black leading-tight">
                    {conflictCount > 0
                      ? `${conflictCount} Konflik Sinkronisasi Open Bill`
                      : !isOnline
                        ? 'Mode Offline Aktif (IndexedDB)'
                        : 'Ada Open Bill Offline Menunggu Sinkronisasi'}
                  </p>
                  <p className="text-[11px] opacity-80 truncate">
                    {conflictCount > 0
                      ? 'Ketuk tombol Konflik pada header atas untuk memilih resolusi data.'
                      : !isOnline
                        ? 'Pembuatan, edit, dan pelunasan Open Bill tetap berjalan & akan di-sync otomatis.'
                        : 'Ketuk Sinkronkan untuk mengirim Open Bill lokal ke server sekarang.'}
                  </p>
                </div>
              </div>
              {isOnline && onSyncOffline && conflictCount === 0 && (
                <button
                  type="button"
                  onClick={onSyncOffline}
                  className="bg-amber-600 hover:bg-amber-700 active:scale-95 text-white px-3 py-1.5 rounded-lg text-[11px] font-black shrink-0 flex items-center gap-1"
                >
                  <RefreshCw size={12} />
                  Sync
                </button>
              )}
            </div>
          )}

          {/* Active Cart Bar (Clean white card, tanpa gradien gelap / tombol kuning mencolok) */}
          {cartItems.length > 0 && onSaveCurrentCartAsOpenBill && (
            <div className="bg-white border border-gray-200/80 border-l-4 border-l-[#001D3D] rounded-xl p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-gray-100 text-gray-700 flex items-center justify-center shrink-0">
                  <ReceiptText size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-gray-500 font-medium">Keranjang kasir aktif</p>
                  <p className="text-sm font-bold text-gray-900 tabular-nums">
                    {cartItems.length} item · Rp{cartTotal.toLocaleString('id-ID')}
                  </p>
                </div>
              </div>
              <button
                onClick={onSaveCurrentCartAsOpenBill}
                className="bg-[#001D3D] hover:bg-black active:scale-[0.98] text-white px-4 py-2.5 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 transition-all shrink-0"
              >
                <Plus size={15} strokeWidth={2.5} />
                Simpan ke Open Bill
              </button>
            </div>
          )}

          {/* Search Bar */}
          <div className="bg-white border border-gray-200/80 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 focus-within:border-gray-400 transition-colors">
            <Search size={16} className="text-gray-400 shrink-0" />
            <input
              type="text"
              placeholder="Cari nama pembeli atau menu..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-transparent text-sm outline-none placeholder:text-gray-400"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-gray-400 hover:text-gray-600">
                <X size={15} />
              </button>
            )}
          </div>

          {/* Empty State */}
          {filteredBills.length === 0 && (
            <div className="bg-white rounded-2xl p-10 text-center border border-gray-200/60 flex flex-col items-center justify-center">
              <ReceiptText size={36} className="text-gray-300 mb-3" />
              <h3 className="font-bold text-sm text-gray-800">Belum ada Open Bill aktif</h3>
              <p className="text-xs text-gray-400 max-w-xs mt-1 leading-relaxed">
                {search 
                  ? 'Tidak ditemukan tagihan yang sesuai dengan pencarian.' 
                  : 'Semua pesanan pelanggan sudah lunas atau belum ada tagihan gantung.'}
              </p>
            </div>
          )}

          {/* List of Open Bills */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredBills.map(bill => {
            const itemCount = (bill.items || []).reduce((acc, i) => acc + (i.quantity || 1), 0)
            const isDineIn = (bill.orderType || '').toLowerCase().includes('tempat') || (bill.orderType || '').toLowerCase().includes('dine')

            return (
              <div 
                key={bill.id_transaction}
                className={`bg-white rounded-3xl p-5 border shadow-sm hover:shadow-md transition-all flex flex-col justify-between ${
                  bill.hasConflict
                    ? 'border-rose-300 ring-1 ring-rose-200'
                    : (bill.isOfflineCreated || bill.isOfflineModified)
                      ? 'border-amber-300'
                      : 'border-gray-200/80'
                }`}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 ${
                        isDineIn 
                          ? 'bg-amber-100 text-amber-900 border border-amber-200' 
                          : 'bg-blue-100 text-blue-900 border border-blue-200'
                      }`}>
                        {isDineIn ? <UtensilsCrossed size={20} /> : <ShoppingBag size={20} />}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-black text-base text-gray-900 leading-tight">
                            {bill.customerName || 'Umum / Guest'}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-[11px] text-gray-400 font-bold">
                            #{bill.queueNo ? `Antrian ${bill.queueNo}` : bill.orderNo}
                          </span>

                          <span className="text-[10px] text-gray-300">•</span>
                          <span className="text-[11px] text-gray-500 font-semibold flex items-center gap-1">
                            <Clock size={11} className="text-gray-400" />
                            {getDurationMinutes(bill.createdAt)} ({formatTime(bill.createdAt)})
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase px-2.5 py-1 rounded-full">
                        BELUM LUNAS
                      </span>
                      {bill.hasConflict ? (
                        <span className="inline-flex items-center gap-1 bg-rose-100 border border-rose-200 text-rose-800 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
                          <AlertTriangle size={10} />
                          KONFLIK SYNC
                        </span>
                      ) : (bill.isOfflineCreated || bill.isOfflineModified) && (
                        <span className="inline-flex items-center gap-1 bg-orange-100 border border-orange-200 text-orange-800 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
                          <CloudOff size={10} />
                          {bill.isOfflineCreated ? 'OFFLINE BARU' : 'UBAH OFFLINE'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Items Preview */}
                  <div className="py-3 space-y-1.5 text-xs text-gray-600">
                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1 flex justify-between">
                      <span>Menu Pesanan ({itemCount} item)</span>
                      <span>{bill.orderType || 'Makan di tempat'}</span>
                    </div>

                    <div className="bg-gray-50/70 rounded-2xl p-3 space-y-1 border border-gray-100 max-h-36 overflow-y-auto no-scrollbar">
                      {(bill.items || []).map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center py-0.5">
                          <span className="font-semibold text-gray-800 truncate pr-2">
                            <span className="font-black text-[#001D3D]">{item.quantity}x</span> {item.menuName || item.name}
                            {item.notes && <span className="text-[10px] text-gray-400 block ml-4">↳ {item.notes}</span>}
                          </span>
                          <span className="text-gray-700 font-bold shrink-0">
                            Rp{((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                          </span>
                        </div>
                      ))}
                    </div>

                    {bill.notes && (
                      <p className="text-[11px] text-gray-500 italic px-1 pt-1">
                        Catatan: "{bill.notes}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Footer: Total & Actions */}
                <div className="pt-3 border-t border-gray-100 space-y-3">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-gray-500 font-semibold">Total Tagihan:</span>
                    <span className="font-black text-xl text-[#001D3D]">
                      Rp{(bill.totalAmount || 0).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Pay Bill Button */}
                    <button
                      onClick={() => onPayBill(bill)}
                      className="col-span-2 bg-[#001D3D] hover:bg-[#002d5e] active:scale-[0.98] text-white py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-blue-900/20 transition-all"
                    >
                      <CheckCircle2 size={16} />
                      Pelunasan / Bayar Sekarang
                    </button>

                    {/* Add/Edit Items */}
                    <button
                      onClick={() => onEditBill(bill)}
                      className="bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-700 py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Edit3 size={14} />
                      Tambah / Ubah Menu
                    </button>

                    {/* Print Temporary Bill */}
                    <button
                      onClick={() => setSelectedBillForPrint(bill)}
                      className="bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-700 py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Printer size={14} />
                      Cetak Slip Bill
                    </button>

                    {/* Cancel Bill */}
                    <button
                      onClick={() => setBillToCancel(bill)}
                      className="col-span-2 text-rose-600 hover:bg-rose-50 active:scale-95 py-1.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-all"
                    >
                      <Trash2 size={13} />
                      Batalkan Tagihan
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        </div>
      </div>

      {/* Modal Cetak Slip Open Bill Sementara */}
      {selectedBillForPrint && (
        <>
          {createPortal(
            <div className="print-only">
              <div className="mx-auto w-[300px] bg-white p-6 text-center font-mono text-[11px] text-black space-y-3 leading-relaxed">
                <div className="space-y-0.5 border-b border-dashed border-gray-400 pb-2">
                  <p className="font-black text-sm">SOTO BENING AMBARAWA</p>
                  <p className="text-[10px]">Cita Rasa Otentik Gurih &amp; Segar</p>
                  <p className="text-[10px]">{new Date(selectedBillForPrint.createdAt).toLocaleString('id-ID')}</p>
                  <p className="font-black text-[10px] pt-1">*** OPEN BILL (BELUM LUNAS) ***</p>
                </div>
                <div className="space-y-1 text-left border-b border-dashed border-gray-400 pb-2">
                  <div className="flex justify-between"><span>No. Bill :</span><span className="font-bold">{selectedBillForPrint.orderNo || '-'}</span></div>
                  <div className="flex justify-between"><span>Pelanggan :</span><span className="font-bold">{selectedBillForPrint.customerName || 'Pelanggan'}</span></div>
                  <div className="flex justify-between"><span>No. Antrian :</span><span className="font-bold">#{selectedBillForPrint.queueNo || '-'}</span></div>
                  <div className="flex justify-between"><span>Tipe :</span><span>{selectedBillForPrint.orderType || 'Makan di tempat'}</span></div>
                  <div className="flex justify-between"><span>Kasir :</span><span>{selectedBillForPrint.cashierName || 'Kasir'}</span></div>
                </div>
                <div className="space-y-1.5 text-left border-b border-dashed border-gray-400 pb-2">
                  {(selectedBillForPrint.items || []).map((item, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <div className="flex justify-between">
                        <span>{item.quantity}x {item.menuName || item.name}</span>
                        <span className="font-bold">Rp{((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}</span>
                      </div>
                      {item.notes && <p className="text-[10px] italic pl-2">* {item.notes}</p>}
                    </div>
                  ))}
                </div>
                <div className="flex justify-between font-black text-sm pt-1">
                  <span>TOTAL TAGIHAN</span>
                  <span>Rp{(selectedBillForPrint.totalAmount || 0).toLocaleString('id-ID')}</span>
                </div>
                {selectedBillForPrint.notes && (
                  <p className="text-[10px] italic pt-1">Catatan: {selectedBillForPrint.notes}</p>
                )}
                <p className="text-[10px] pt-2">Silakan lakukan pelunasan di kasir saat selesai. Terima kasih!</p>
              </div>
            </div>,
            document.body
          )}
          <div className="fixed inset-0 bg-black/60 z-[200] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in no-print">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-gray-100 flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between shrink-0 bg-gray-50">
              <div className="flex items-center gap-2">
                <Printer size={18} className="text-[#001D3D]" />
                <h3 className="font-black text-sm text-gray-900">Slip Open Bill (Bayar Nanti)</h3>
              </div>
              <button 
                onClick={() => setSelectedBillForPrint(null)} 
                className="p-1 hover:bg-gray-200 rounded-full transition-colors text-gray-400"
              >
                <X size={18} />
              </button>
            </div>

            {/* Bill Preview Paper */}
            <div className="p-5 overflow-y-auto no-scrollbar font-mono text-xs space-y-3 bg-white text-gray-800">
              <div className="text-center space-y-0.5 border-b border-dashed border-gray-300 pb-3">
                <p className="font-black text-sm">SOTO BENING AMBARAWA</p>
                <p className="text-[10px] text-gray-500">Cita Rasa Otentik Gurih & Segar</p>
                <p className="text-[10px] text-gray-400">{new Date(selectedBillForPrint.createdAt).toLocaleString('id-ID')}</p>
                <div className="inline-block bg-amber-100 text-amber-900 px-2 py-0.5 rounded text-[10px] font-black mt-1">
                  *** OPEN BILL (BELUM LUNAS) ***
                </div>
              </div>

              <div className="space-y-1 text-[11px] border-b border-dashed border-gray-300 pb-2">
                <div className="flex justify-between">
                  <span>Nama Pembeli:</span>
                  <span className="font-bold">{selectedBillForPrint.customerName || 'Pelanggan'}</span>
                </div>
                <div className="flex justify-between">
                  <span>No. Antrian:</span>
                  <span className="font-bold">#{selectedBillForPrint.queueNo || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tipe:</span>
                  <span>{selectedBillForPrint.orderType || 'Makan di tempat'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir:</span>
                  <span>{selectedBillForPrint.cashierName || 'Kasir'}</span>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-1.5 border-b border-dashed border-gray-300 pb-3">
                {(selectedBillForPrint.items || []).map((item, idx) => (
                  <div key={idx} className="flex justify-between text-[11px]">
                    <span className="flex-1 pr-2 truncate">
                      {item.quantity}x {item.menuName || item.name}
                    </span>
                    <span className="font-bold">
                      Rp{((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center text-sm font-black pt-1">
                <span>TOTAL TAGIHAN:</span>
                <span className="text-base text-[#001D3D]">
                  Rp{(selectedBillForPrint.totalAmount || 0).toLocaleString('id-ID')}
                </span>
              </div>

              {selectedBillForPrint.notes && (
                <p className="text-[10px] text-gray-500 italic text-center pt-2">
                  Catatan: {selectedBillForPrint.notes}
                </p>
              )}

              <p className="text-[9px] text-gray-400 text-center pt-2">
                Silakan lakukan pelunasan di kasir saat selesai. Terima kasih!
              </p>
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex gap-2 shrink-0">
              <button
                onClick={() => setSelectedBillForPrint(null)}
                className="flex-1 py-2.5 bg-gray-200 text-gray-700 font-bold rounded-xl text-xs hover:bg-gray-300 transition-colors"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  window.print()
                }}
                className="flex-1 py-2.5 bg-[#001D3D] text-white font-bold rounded-xl text-xs hover:bg-[#002d5e] flex items-center justify-center gap-1.5 shadow-md shadow-blue-900/20 transition-all"
              >
                <Printer size={15} />
                Cetak ke Printer
              </button>
            </div>
          </div>
        </div>
        </>
      )}

      {/* Confirmation Modal to Cancel Open Bill */}
      {billToCancel && (
        <UIModal
          isOpen={!!billToCancel}
          type="confirm"
          title="Batalkan Open Bill?"
          message={`Yakin ingin membatalkan tagihan untuk "${billToCancel.customerName || 'pelanggan ini'}"? Tagihan ini akan dihapus secara permanen.`}
          confirmText="Ya, Batalkan"
          cancelText="Kembali"
          onConfirm={() => {
            const id = billToCancel.id_transaction
            setBillToCancel(null)
            onCancelBill(id)
          }}
          onCancel={() => setBillToCancel(null)}
        />
      )}
    </div>
  )
}
