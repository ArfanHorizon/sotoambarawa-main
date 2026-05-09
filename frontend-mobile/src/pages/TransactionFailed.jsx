import { RefreshCw, AlertCircle, ChevronLeft, DatabaseZap, WifiOff, ShieldAlert, Info, ArrowRight } from 'lucide-react'

export default function TransactionFailed({ error, onRetry, onBack }) {
  return (
    <div className="flex flex-col h-screen w-full bg-white text-[#001D3D] font-sans relative overflow-hidden">
      {/* Immersive Background Decorations */}
      <div className="absolute top-[-10%] right-[-10%] w-[400px] h-[400px] bg-rose-50/50 rounded-full blur-[100px] animate-pulse" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[300px] h-[300px] bg-blue-50/50 rounded-full blur-[80px]" />

      {/* Header */}
      <header className="flex items-center gap-4 px-6 py-6 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
        <button onClick={onBack} className="w-12 h-12 flex items-center justify-center hover:bg-gray-50 rounded-2xl transition-all active:scale-90 -ml-2">
          <ChevronLeft size={28} strokeWidth={2.5} className="text-[#001D3D]" />
        </button>
        <div className="flex flex-col">
           <h1 className="font-black text-xl tracking-tighter leading-none mb-1 text-[#001D3D]">Recovery Console</h1>
           <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.4em] leading-none">Diagnostic & Troubleshooting</p>
        </div>
        <div className="ml-auto">
           <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500 border border-rose-100">
              <ShieldAlert size={20} />
           </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-8 text-center relative z-10 animate-in fade-in zoom-in-95 duration-1000">
        {/* Error Icon Animation */}
        <div className="relative mb-14">
          <div className="w-32 h-32 bg-rose-500 rounded-[3rem] flex items-center justify-center shadow-[0_20px_50px_rgba(244,63,94,0.3)] animate-in bounce-in duration-1000 relative z-10">
            <DatabaseZap size={64} className="text-white" strokeWidth={2.5} />
          </div>
          <div className="absolute -inset-6 bg-rose-500/10 rounded-[4rem] blur-2xl animate-pulse" />
          <div className="absolute -top-6 -right-6 w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-xl border border-gray-100 animate-bounce duration-[2000ms]">
             <AlertCircle size={24} className="text-rose-500" />
          </div>
        </div>

        <div className="space-y-3 mb-12">
           <h1 className="text-5xl font-black tracking-tighter leading-none text-[#001D3D]">Process<br/>Obstructed</h1>
           <div className="flex items-center justify-center gap-3">
              <div className="h-[1px] w-8 bg-gray-100" />
              <p className="text-rose-500 text-[11px] font-black uppercase tracking-[0.5em]">Synchronization Failed</p>
              <div className="h-[1px] w-8 bg-gray-100" />
           </div>
        </div>

        {/* High-Fidelity Diagnostic Card */}
        <div className="w-full max-w-sm bg-white rounded-[3.5rem] p-10 border border-gray-100 shadow-2xl space-y-8 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-rose-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
          
          <div className="flex items-start gap-6 text-left">
             <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center border border-rose-100 shrink-0 group-hover:rotate-12 transition-transform duration-500">
                <WifiOff size={28} className="text-rose-500" />
             </div>
             <div className="space-y-2">
                <h4 className="font-black text-gray-400 text-[10px] uppercase tracking-[0.4em] leading-none">Analysis Report</h4>
                <p className="text-[12px] text-[#001D3D] font-black leading-relaxed tracking-tight">
                   {error || "The system encountered a structural disruption while synchronizing transaction vectors to the central ledger."}
                </p>
             </div>
          </div>
          
          <div className="pt-8 border-t border-gray-50">
             <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.4em] text-gray-300">
                <span>Diagnostic Signature</span>
                <span className="text-rose-500 bg-rose-50 px-3 py-1 rounded-xl border border-rose-100">ERR_SYNC_V1_FAILED</span>
             </div>
          </div>
        </div>
      </main>

      {/* World-Class Footer Actions */}
      <footer className="p-10 bg-gray-50 backdrop-blur-3xl border-t border-gray-100 space-y-6 shrink-0 relative z-20">
        <button 
          onClick={onRetry}
          className="w-full bg-[#001D3D] text-white py-6 rounded-[2.5rem] font-black text-sm uppercase tracking-[0.4em] shadow-2xl shadow-blue-900/30 transition-all active:scale-[0.98] hover:bg-black flex items-center justify-center gap-4 group"
        >
          <span>INITIATE RECOVERY</span>
          <RefreshCw size={24} className="group-hover:rotate-180 transition-transform duration-1000" />
        </button>
        
        <button 
          onClick={onBack}
          className="w-full bg-white text-[#001D3D] py-6 rounded-[2.5rem] font-black text-[11px] uppercase tracking-[0.3em] border border-gray-100 shadow-xl shadow-blue-900/5 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
        >
          <ArrowRight size={18} className="rotate-180 opacity-40" />
          <span>RETURN TO REQUISITION</span>
        </button>
      </footer>

      {/* Global Background Elements */}
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />
    </div>
  )
}
