import React, { useState } from 'react'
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
  RefreshCw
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
  onRefresh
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
    <div className="flex flex-col h-full w-full bg-[#f8fafc] text-gray-900 font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-30 shrink-0 bg-white border-b border-gray-100 shadow-sm pt-[env(safe-area-inset-top,0px)]">
        <div className="min-h-[56px] px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button 
              onClick={onBack} 
              className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-full transition-colors -ml-2 text-gray-700 shrink-0" 
              aria-label="Kembali"
            >
              <ChevronLeft size={22} strokeWidth={2.5} />
            </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-black text-lg text-gray-900 tracking-tight leading-normal py-0.5 select-none">
                Open Bill
              </h1>
              <span className="bg-amber-100 text-amber-900 text-[11px] font-black px-2 py-0.5 rounded-full border border-amber-200">
                {openBills.length} Tagihan
              </span>
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Kelola pesanan gantung & bayar nanti pelanggan
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {onRefresh && (
            <button 
              onClick={onRefresh} 
              className="p-2 text-gray-500 hover:text-[#001D3D] hover:bg-gray-100 rounded-xl transition-all"
              title="Perbarui Data"
            >
              <RefreshCw size={18} />
            </button>
          )}
        </div>
        </div>
      </header>

      {/* Main Scrollable Area */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4 pb-28">
        {/* Banner: Active Cart Prompt to Save as Open Bill */}
        {cartItems.length > 0 && onSaveCurrentCartAsOpenBill && (
          <div className="bg-gradient-to-r from-blue-900 via-[#001D3D] to-blue-950 text-white p-4 rounded-2xl shadow-lg shadow-blue-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <ReceiptText size={20} className="text-blue-300" />
              </div>
              <div>
                <p className="text-[11px] text-blue-200 uppercase font-bold tracking-wider">Keranjang Aktif Kasir</p>
                <p className="text-sm font-black">
                  {cartItems.length} Item • Total: Rp{cartTotal.toLocaleString('id-ID')}
                </p>
              </div>
            </div>
            <button
              onClick={onSaveCurrentCartAsOpenBill}
              className="bg-amber-400 hover:bg-amber-300 active:scale-95 text-gray-950 px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow transition-all shrink-0"
            >
              <Plus size={16} strokeWidth={3} />
              Simpan Sebagai Open Bill
            </button>
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 bg-white border border-gray-200 rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 shadow-sm focus-within:ring-2 focus-within:ring-blue-100 focus-within:border-[#001D3D] transition-all">
            <Search size={18} className="text-gray-400 shrink-0" />
            <input
              type="text"
              placeholder="Cari nama pembeli atau menu..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-transparent text-sm font-medium outline-none placeholder:text-gray-400"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex bg-gray-100 p-1 rounded-2xl shrink-0">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'dine-in', label: 'Makan di Tempat' },
              { id: 'takeaway', label: 'Bawa Pulang' }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setFilterType(f.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  filterType === f.id
                    ? 'bg-white text-[#001D3D] shadow-sm'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Empty State */}
        {filteredBills.length === 0 && (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm flex flex-col items-center justify-center my-6">
            <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mb-3">
              <ReceiptText size={32} />
            </div>
            <h3 className="font-black text-base text-gray-800">Tidak Ada Open Bill Aktif</h3>
            <p className="text-xs text-gray-400 max-w-xs mt-1 leading-relaxed">
              {search 
                ? 'Tidak ditemukan tagihan yang sesuai dengan kata kunci pencarian.' 
                : 'Semua pesanan pelanggan sudah lunas atau belum ada tagihan gantung yang disimpan.'}
            </p>
          </div>
        )}

        {/* List of Open Bills */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBills.map(bill => {
            const itemCount = (bill.items || []).reduce((acc, i) => acc + (i.quantity || 1), 0)
            const isDineIn = (bill.orderType || '').toLowerCase().includes('tempat') || (bill.orderType || '').toLowerCase().includes('dine')

            return (
              <div 
                key={bill.id_transaction}
                className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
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

                    <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase px-2.5 py-1 rounded-full shrink-0">
                      BELUM LUNAS
                    </span>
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

      {/* Modal Cetak Slip Open Bill Sementara */}
      {selectedBillForPrint && (
        <div className="fixed inset-0 bg-black/60 z-[200] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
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
