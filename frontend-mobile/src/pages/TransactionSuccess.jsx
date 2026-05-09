import { useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Share2, Printer, PlusCircle, ReceiptText, ChevronRight, Store, Sparkles, ShieldCheck, ArrowRight, Wallet } from 'lucide-react'
import ShareReceiptModal, { ThermalReceipt } from '../components/ShareReceiptModal'

export default function TransactionSuccess({ transaction, onNewOrder }) {
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col h-screen w-full bg-white text-[#001D3D] font-sans relative overflow-hidden">
      {/* Immersive Background System */}
      <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-emerald-50/50 rounded-full blur-[100px] animate-pulse" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[300px] h-[300px] bg-blue-50/50 rounded-full blur-[80px]" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_center,rgba(0,29,61,0.02)_0%,transparent_70%)] pointer-events-none" />

      {/* Hidden thermal receipt for physical printing rendered outside #root */}
      {createPortal(
        <div className="print-only">
           <ThermalReceipt transaction={transaction} className="print-only" />
        </div>,
        document.body
      )}

      <main className="flex-1 flex flex-col items-center justify-center px-8 text-center no-print relative z-10 animate-in fade-in zoom-in-95 duration-1000">
        {/* Success Icon Mastery */}
        <div className="relative mb-14">
          <div className="w-32 h-32 bg-[#001D3D] rounded-[3rem] flex items-center justify-center shadow-[0_20px_50px_rgba(0,29,61,0.2)] animate-in bounce-in duration-1000 relative z-10">
            <CheckCircle2 size={64} className="text-white" strokeWidth={2.5} />
          </div>
          <div className="absolute -inset-6 bg-[#001D3D]/5 rounded-[4rem] blur-2xl animate-pulse" />
          <div className="absolute -top-6 -right-6 w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-xl border border-gray-100 animate-bounce duration-[2000ms]">
             <Sparkles size={20} className="text-amber-500" />
          </div>
        </div>

        <div className="space-y-3 mb-12">
           <h1 className="text-5xl font-black tracking-tighter leading-none text-[#001D3D]">Payment<br/>Successful</h1>
           <div className="flex items-center justify-center gap-3">
              <div className="h-[1px] w-8 bg-[#001D3D]/10" />
              <p className="text-emerald-500 text-[11px] font-black uppercase tracking-[0.5em]">Ledger Updated</p>
              <div className="h-[1px] w-8 bg-[#001D3D]/10" />
           </div>
        </div>

        {/* High-Fidelity Transaction Audit Card */}
        <div className="w-full max-w-sm bg-white rounded-[3.5rem] p-10 border border-gray-100 shadow-2xl space-y-8 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
          
          <div className="flex justify-between items-end border-b border-gray-50 pb-8">
             <div className="text-left">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.4em] mb-2">Queue Identity</p>
                <div className="flex items-baseline gap-2">
                   <span className="text-xl font-black text-emerald-500/20">#</span>
                   <h2 className="text-6xl font-black tracking-tighter text-[#001D3D] leading-none">{transaction.queueNo || '00'}</h2>
                </div>
             </div>
             <div className="text-right flex flex-col items-end">
                <div className="bg-[#ffc300] px-4 py-2 rounded-2xl shadow-xl shadow-amber-400/20 mb-3 border border-amber-300">
                   <p className="text-[14px] font-black text-[#001D3D] tracking-tighter leading-none">Rp{transaction.totalAmount?.toLocaleString('id-ID') || '-'}</p>
                </div>
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em]">Settled Amount</p>
             </div>
          </div>

          <div className="space-y-5 pt-2">
            <div className="flex justify-between items-center group/item">
              <div className="flex items-center gap-2">
                 <ShieldCheck size={14} className="text-gray-300 group-hover/item:text-emerald-500 transition-colors" />
                 <span className="text-gray-400 font-black uppercase tracking-[0.3em] text-[9px]">Audit ID</span>
              </div>
              <span className="text-[#001D3D] font-black tracking-widest text-[10px] bg-gray-50 px-3 py-1 rounded-xl border border-gray-100">
                {transaction.id_transaction 
                  ? `TRX-${transaction.id_transaction}` 
                  : transaction.orderNo}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                 <ReceiptText size={14} className="text-gray-300" />
                 <span className="text-gray-400 font-black uppercase tracking-[0.3em] text-[9px]">Timestamp</span>
              </div>
              <span className="text-[#001D3D] font-bold tracking-tight text-[11px]">{transaction.timestamp || new Date().toLocaleTimeString('id-ID')}</span>
            </div>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                 <Wallet size={14} className="text-gray-300" />
                 <span className="text-gray-400 font-black uppercase tracking-[0.3em] text-[9px]">Channel</span>
              </div>
              <div className="flex items-center gap-2 bg-gray-50 text-[#001D3D] px-3 py-1.5 rounded-xl border border-gray-100 group-hover:bg-gray-100 transition-colors">
                 <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                 <span className="text-[10px] font-black uppercase tracking-[0.2em]">{transaction.method}</span>
              </div>
            </div>
          </div>


          {transaction.notes && (
            <div className="pt-8 border-t border-white/5 text-left relative z-10">
              <div className="flex items-center gap-3 mb-3">
                 <div className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center text-white/20">
                    <ReceiptText size={16} />
                 </div>
                 <span className="text-white/30 font-black uppercase tracking-[0.4em] text-[9px]">Special Annotations</span>
              </div>
              <div className="bg-white/5 p-5 rounded-2xl border border-white/5">
                 <p className="text-white/70 font-black italic text-[12px] leading-relaxed tracking-tight">"{transaction.notes}"</p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* World-Class Footer Actions */}
      <footer className="p-10 bg-gray-50 backdrop-blur-3xl border-t border-gray-100 space-y-6 shrink-0 no-print relative z-20">
        <div className="grid grid-cols-2 gap-5">
          <button 
            onClick={() => setIsShareModalOpen(true)}
            className="flex items-center justify-center gap-4 py-6 bg-white hover:bg-blue-50 border border-gray-100 rounded-[2rem] font-black text-[11px] uppercase tracking-[0.3em] text-[#001D3D] transition-all active:scale-[0.95] group shadow-xl shadow-blue-900/5"
          >
            <Share2 size={20} className="text-blue-500 group-hover:scale-110 group-hover:rotate-12 transition-all duration-500" />
            DISPATCH
          </button>
          <button 
            onClick={handlePrint}
            className="flex items-center justify-center gap-4 py-6 bg-white hover:bg-emerald-50 border border-gray-100 rounded-[2rem] font-black text-[11px] uppercase tracking-[0.3em] text-[#001D3D] transition-all active:scale-[0.95] group shadow-xl shadow-blue-900/5"
          >
            <Printer size={20} className="text-emerald-500 group-hover:scale-110 group-hover:-translate-y-1 transition-all duration-500" />
            ARCHIVE
          </button>
        </div>
        
        <button 
          onClick={onNewOrder}
          className="w-full bg-[#001D3D] text-white py-6 rounded-[2rem] font-black text-sm uppercase tracking-[0.4em] shadow-2xl shadow-blue-900/30 transition-all active:scale-[0.98] hover:bg-black flex items-center justify-center gap-4 group"
        >
          <span>INITIATE NEW ORDER</span>
          <ArrowRight size={24} className="group-hover:translate-x-3 transition-transform duration-700" />
        </button>
        
        <div className="text-center opacity-40 group hover:opacity-60 transition-opacity">
           <div className="flex items-center justify-center gap-3 text-[10px] font-black uppercase tracking-[0.6em] text-gray-300">
              <Store size={12} />
              <span>Soto Ambarawa POS Enterprise</span>
           </div>
        </div>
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
