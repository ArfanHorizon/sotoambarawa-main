import { Store, WifiHigh } from 'lucide-react'

export default function Header() {
  return (
    <header className="flex justify-between items-center pb-6 border-b border-gray-100 shrink-0">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30 ring-4 ring-emerald-500/10">
          <Store size={26} strokeWidth={2.5} />
        </div>
        <div>
          <h1 className="text-xl font-black bg-gradient-to-r from-emerald-700 to-teal-700 bg-clip-text text-transparent tracking-tight leading-none">Soto Bening</h1>
          <p className="text-gray-400 text-[10px] font-bold mt-1.5 uppercase tracking-wider">POS System v1</p>
        </div>
      </div>
      
      {/* Status & Cashier Badge */}
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold px-3 py-1.5 bg-green-50 text-green-700 rounded-full border border-green-100">
          <WifiHigh size={14} className="stroke-2" />
          <span>Online</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 border-2 border-white shadow-sm flex items-center justify-center overflow-hidden">
            <span className="text-emerald-700 font-bold text-xs">A</span>
          </div>
          <div className="hidden sm:block text-sm">
            <p className="font-black text-gray-800 leading-none">Admin</p>
            <p className="text-emerald-600 text-[10px] uppercase font-bold mt-0.5 tracking-wider">Kasir 1</p>
          </div>
        </div>
      </div>
    </header>
  )
}
