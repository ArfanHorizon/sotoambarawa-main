import { Menu, ShoppingBag, ReceiptText } from 'lucide-react'

export default function TopHeader({ title = 'Soto Bening', onMenuClick, onCartClick, cartCount = 0, onlineOrderCount = 0, onOnlineOrdersClick }) {
  return (
    <header className="flex justify-between items-center px-6 py-4 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[200] safe-top">
      <div className="flex items-center gap-4 text-gray-900">
        <button
          onClick={onMenuClick}
          className="w-10 h-10 flex items-center justify-center hover:bg-gray-50 active:scale-90 rounded-xl transition-all text-gray-400"
          aria-label="Buka Menu"
        >
          <Menu size={24} strokeWidth={2.5} />
        </button>
        <div className="flex flex-col">
           <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">
             {title}
           </h1>
           <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Ambarawa Branch</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Online Orders */}
        <button
          onClick={onOnlineOrdersClick}
          className="relative w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-amber-50 text-gray-400 hover:text-amber-500 rounded-xl transition-all group border border-gray-100"
          aria-label={`Pesanan Online (${onlineOrderCount})`}
        >
          <ShoppingBag size={20} strokeWidth={2.2} className="group-active:scale-90 transition-transform" />
          {onlineOrderCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 border-2 border-white rounded-lg flex items-center justify-center text-[10px] font-black text-white shadow-lg shadow-rose-500/20 animate-pulse">
              {onlineOrderCount > 9 ? '9+' : onlineOrderCount}
            </span>
          )}
        </button>

        {/* Cart Button */}
        <button
          onClick={onCartClick}
          className="relative w-10 h-10 flex items-center justify-center bg-[#ffc300] text-[#001D3D] rounded-xl transition-all shadow-lg shadow-amber-400/20 active:scale-90 border border-amber-300"
          aria-label={`Keranjang (${cartCount} item)`}
        >
          <ReceiptText size={20} strokeWidth={2.2} />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#001D3D] border-2 border-white rounded-lg flex items-center justify-center text-[10px] font-black text-white shadow-lg shadow-blue-900/20">
              {cartCount > 9 ? '9+' : cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}
