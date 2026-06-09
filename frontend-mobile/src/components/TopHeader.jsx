import { Menu, ReceiptText, ShoppingBag } from 'lucide-react'

export default function TopHeader({ title = 'Soto Bening', onMenuClick, onCartClick, cartCount = 0, onlineOrderCount = 0, onOnlineOrdersClick }) {
  return (
    <header className="flex justify-between items-center px-4 py-3 bg-white/70 backdrop-blur-xl border-b border-white/50 shadow-[0_4px_30px_rgba(0,0,0,0.03)] shrink-0 sticky top-0 z-50 safe-top">
      <div className="flex items-center gap-1 text-gray-800">
        <button
          onClick={onMenuClick}
          className="p-2 hover:bg-gray-100 active:bg-gray-200 rounded-lg transition-colors"
          aria-label="Buka Menu"
        >
          <Menu size={22} strokeWidth={2.5} />
        </button>
        <h1 className="font-black text-lg tracking-tight bg-gradient-to-r from-emerald-700 to-teal-700 bg-clip-text text-transparent ml-1">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-1">
        {/* Online Orders */}
        <button
          onClick={onOnlineOrdersClick}
          className="relative p-2 hover:bg-gray-100 active:bg-gray-200 rounded-lg transition-colors"
          aria-label={`Pesanan Online (${onlineOrderCount})`}
        >
          <ShoppingBag size={20} strokeWidth={2} />
          {onlineOrderCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-black text-white px-1 animate-pulse">
              {onlineOrderCount > 99 ? '99+' : onlineOrderCount}
            </span>
          )}
        </button>

        {/* Cart */}
        <button
          onClick={onCartClick}
          className="relative p-2 hover:bg-gray-100 active:bg-gray-200 rounded-lg transition-colors"
          aria-label={`Keranjang (${cartCount} item)`}
        >
          <ReceiptText size={22} strokeWidth={2} />
          {cartCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-yellow-400 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-black text-black px-1">
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}
