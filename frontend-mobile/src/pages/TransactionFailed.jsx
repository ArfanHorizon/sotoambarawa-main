import { XCircle, RefreshCw, AlertCircle, ChevronLeft } from 'lucide-react'

export default function TransactionFailed({ error, onRetry, onBack }) {
  return (
    <div className="flex flex-col h-screen w-full bg-white text-gray-900 font-sans mx-auto max-w-md relative overflow-hidden">
      {/* Header */}
      <header className="flex items-center px-4 py-4 bg-white border-b border-gray-100 shrink-0">
        <button onClick={onBack} className="p-1 mr-2 hover:bg-gray-100 rounded-full transition-colors">
          <ChevronLeft size={24} strokeWidth={2.5} />
        </button>
        <h1 className="font-bold text-[17px] tracking-tight">Transaksi Gagal</h1>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-8 text-center">
        {/* Error Icon Animation */}
        <div className="relative mb-10">
          <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center animate-pulse">
            <XCircle size={60} className="text-red-500" strokeWidth={1.5} />
          </div>
          <div className="absolute -top-1 -right-1 w-6 h-6 bg-red-200 rounded-full flex items-center justify-center border-4 border-white">
             <AlertCircle size={12} className="text-red-600" />
          </div>
        </div>

        <h1 className="text-2xl font-black text-gray-900 mb-3 tracking-tight italic uppercase">Opps! Gagal Simpan</h1>
        <p className="text-sm text-gray-400 leading-relaxed mb-10 max-w-[240px]">
          {error || "Terjadi kesalahan sistem saat mencoba menyimpan transaksi ke database."}
        </p>

        {/* Action Card */}
        <div className="w-full bg-red-50/50 rounded-2xl p-6 border border-red-100 space-y-4">
           <div className="flex items-start gap-4 text-left">
              <div className="bg-red-500 p-2 rounded-lg shrink-0 mt-0.5">
                 <RefreshCw size={16} className="text-white" />
              </div>
              <div>
                 <h4 className="font-black text-red-900 text-[11px] uppercase tracking-widest mb-1">Solusi Cepat</h4>
                 <p className="text-[10px] text-red-700/70 leading-normal">
                    Pastikan koneksi internet/server stabil, lalu klik tombol **Coba Lagi** di bawah.
                 </p>
              </div>
           </div>
        </div>
      </main>

      {/* Footer Actions */}
      <footer className="p-6 bg-white border-t border-gray-100 space-y-3 shrink-0 no-print">
        <button 
          onClick={onRetry}
          className="w-full bg-[#001D3D] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-900/10 hover:bg-black transition-all active:scale-[0.98] flex items-center justify-center gap-2"
        >
          <RefreshCw size={18} />
          Coba Lagi
        </button>
        
        <button 
          onClick={onBack}
          className="w-full bg-white text-gray-600 py-4 rounded-xl font-black text-xs uppercase tracking-widest border border-gray-100 hover:bg-gray-50 transition-all active:scale-[0.98]"
        >
          Kembali ke Detail
        </button>
      </footer>
    </div>
  )
}
