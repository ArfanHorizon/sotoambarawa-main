import { Store, WifiHigh } from 'lucide-react'

export default function Header() {
  return (
    <header className="flex justify-between items-center pb-6 border-b border-gray-100 shrink-0">
      <div className="flex items-center gap-3">
        <div className="bg-black text-yellow-400 p-2.5 rounded-2xl shadow-sm">
          <Store size={22} className="stroke-[2.5px]" />
        </div>
        <div>
          <h1 className="font-bold text-xl tracking-tight text-gray-900 leading-none">Soto Bening</h1>
          <p className="text-gray-400 text-xs font-medium mt-1 uppercase tracking-wider">POS System v1</p>
        </div>
      </div>
      
      {/* Status & Cashier Badge */}
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold px-3 py-1.5 bg-green-50 text-green-700 rounded-full border border-green-100">
          <WifiHigh size={14} className="stroke-2" />
          <span>Online</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-yellow-100 border-2 border-white shadow-sm flex items-center justify-center overflow-hidden">
            <span className="text-yellow-700 font-bold text-xs">A</span>
          </div>
          <div className="hidden sm:block text-sm">
            <p className="font-semibold text-gray-800 leading-none">Admin</p>
            <p className="text-gray-400 text-[10px] uppercase font-bold mt-0.5">Kasir 1</p>
          </div>
        </div>
      </div>
    </header>
  )
}
