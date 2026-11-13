import { useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Share2, Printer, PlusCircle, CloudOff } from 'lucide-react'
import ShareReceiptModal, { ThermalReceipt } from '../components/ShareReceiptModal'

export default function TransactionSuccess({ transaction, onNewOrder }) {
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const displayOrderNo = transaction.orderNo 
    ? transaction.orderNo 
    : (typeof transaction.id_transaction === 'number'
        ? `TRX-${new Date().toLocaleDateString('id-ID', {day:'2-digit', month:'2-digit', year:'2-digit'}).replace(/\//g,'')}${transaction.id_transaction}`
        : transaction.id_transaction)

  return (
    <div className="flex flex-col h-screen w-full bg-white text-gray-900 font-sans relative overflow-hidden">
      {/* Hidden thermal receipt for physical printing rendered outside #root */}
      {createPortal(
        <div className="print-only">
           <ThermalReceipt transaction={transaction} className="print-only" />
        </div>,
        document.body
      )}

      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center no-print">
        {/* Success Icon Animation Placeholder */}
        <div className="relative mb-6">
          <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center animate-bounce">
            <CheckCircle2 size={48} className="text-green-500" />
          </div>
          <div className="absolute -top-2 -right-2 w-4 h-4 bg-green-300 rounded-full animate-ping"></div>
          <div className="absolute -bottom-1 -left-3 w-3 h-3 bg-green-200 rounded-full animate-ping"></div>
        </div>

        <h1 className="text-2xl font-black text-gray-900 mb-4 tracking-tight">Transaksi Sukses!</h1>

        {transaction.isOffline && (
          <div className="mb-6 px-4 py-3 bg-amber-50 border border-amber-200 rounded-2xl text-left flex items-start gap-3 w-full max-w-sm shadow-sm">
            <CloudOff size={18} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-black text-amber-900 leading-tight">Tersimpan di Antrean Offline</p>
              <p className="text-[11px] text-amber-700/90 mt-0.5 leading-snug">
                Transaksi disimpan aman di perangkat dan otomatis disinkronkan ke server saat internet kembali aktif.
              </p>
            </div>
          </div>
        )}

        {/* Transaction Info Card */}
        <div className="w-full bg-gray-50 rounded-2xl p-6 space-y-4 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">No. Order</span>
            <span className="text-gray-700 font-black tracking-tight">
              {displayOrderNo}
            </span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Nomor Antrian</span>
            <span className="text-xl font-black text-[#001D3D]">#{transaction.queueNo || '-'}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Metode Pembayaran</span>
            <span className="text-gray-700 font-black tracking-tight">{transaction.method}</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Tanggal</span>
            <span className="text-gray-700 font-black tracking-tight">{transaction.timestamp}</span>
          </div>
          {transaction.notes && (
            <div className="pt-3 border-t border-gray-100 text-left">
              <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px] block mb-1">Catatan</span>
              <p className="text-gray-700 font-medium italic text-xs bg-white p-2 rounded-lg border border-gray-100">"{transaction.notes}"</p>
            </div>
          )}
        </div>
      </main>

      {/* Footer Actions */}
      <footer className="p-6 bg-white border-t border-gray-100 space-y-3 shrink-0 no-print">
        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => setIsShareModalOpen(true)}
            className="flex items-center justify-center gap-2 py-4 border-2 border-gray-900 rounded-xl font-black text-xs uppercase tracking-widest text-gray-900 hover:bg-gray-50 transition-all active:scale-[0.98]"
          >
            <Share2 size={18} />
            Bagikan Struk
          </button>
          <button 
            onClick={handlePrint}
            className="flex items-center justify-center gap-2 py-4 border-2 border-gray-900 rounded-xl font-black text-xs uppercase tracking-widest text-gray-900 hover:bg-gray-50 transition-all active:scale-[0.98]"
          >
            <Printer size={18} />
            Cetak Struk
          </button>
        </div>
        
        <button 
          onClick={onNewOrder}
          className="w-full bg-[#001D3D] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-900/10 hover:bg-black transition-all active:scale-[0.98] flex items-center justify-center gap-2"
        >
          <PlusCircle size={18} />
          Buat Pesanan Baru
        </button>
      </footer>

      {isShareModalOpen && (
        <ShareReceiptModal 
          transaction={transaction} 
          onClose={() => setIsShareModalOpen(false)} 
        />
      )}
    </div>
  )
}
