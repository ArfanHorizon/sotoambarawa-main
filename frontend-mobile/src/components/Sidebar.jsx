import {
  X,
  ChevronRight,
  Calculator,
  ReceiptText,
  FileText,
  SlidersHorizontal,
  Store,
  Users,
  ShoppingBag,
  HeadphonesIcon,
  RotateCw,
  User as UserIcon,
  LogOut
} from 'lucide-react'

export default function Sidebar({ 
  isOpen, 
  onClose, 
  onNavigate, 
  currentView, 
  onlineOrderCount = 0, 
  openBillCount = 0, 
  onLogout, 
  username
}) {
  const handleNav = (view) => {
    if (onNavigate) onNavigate(view)
    onClose()
  }

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[100] transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Drawer */}
      <div
        className={`fixed inset-y-0 left-0 w-[280px] bg-white/90 backdrop-blur-xl border-r border-white/50 z-[110] shadow-[0_0_40px_rgba(0,0,0,0.05)] transform transition-transform duration-300 ease-in-out flex flex-col shrink-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Section */}
        <div className="p-5 border-b border-gray-100 flex-shrink-0 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 rounded-full transition-colors"
            aria-label="Tutup sidebar"
          >
            <X size={18} />
          </button>

          {/* Outlet */}
          <button className="flex items-center justify-between bg-gray-50 hover:bg-gray-100 px-4 py-2.5 rounded-full w-[85%] border border-gray-100 transition-colors mb-5">
            <span className="text-xs font-bold text-gray-600">Outlet: <span className="text-gray-900">Soto Bening</span></span>
            <ChevronRight size={14} strokeWidth={3} className="text-gray-900" />
          </button>

          {/* User */}
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#001D3D] flex items-center justify-center text-white shadow-lg shadow-blue-900/20 shrink-0">
              <UserIcon size={26} strokeWidth={2.5} />
            </div>
            <div className="flex flex-col">
              <span className="font-black text-gray-800 text-lg leading-tight truncate max-w-[150px]">{username || 'Kasir'}</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#001D3D]"></span>
                </span>
                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Soto Bening POS</span>
              </div>
            </div>
          </div>
        </div>

        {/* Menu Items */}
        <div className="flex-1 overflow-y-auto py-2 no-scrollbar">
          <nav className="flex flex-col">
            <MenuItem icon={<Calculator />} label="Kasir" active={currentView === 'main'} onClick={() => handleNav('main')} />
            <MenuItem 
              icon={<ReceiptText />} 
              label="Open Bill (Bayar Nanti)" 
              active={currentView === 'open-bills'} 
              badge={openBillCount > 0 && <span className="bg-amber-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-full">{openBillCount}</span>}
              onClick={() => handleNav('open-bills')} 
            />
            <MenuItem icon={<FileText />} label="Riwayat Transaksi" active={currentView === 'history'} onClick={() => handleNav('history')} />
            <MenuItem icon={<SlidersHorizontal />} label="Kelola Produk" active={currentView === 'products'} onClick={() => handleNav('products')} />
            <MenuItem icon={<Store />} label="Kelola Toko" active={currentView === 'store'} onClick={() => handleNav('store')} />
            <MenuItem icon={<Users />} label="Pelanggan" active={currentView === 'customers'} onClick={() => handleNav('customers')} />
            <MenuItem
              icon={<ShoppingBag />}
              label="Toko Online"
              active={currentView === 'online-orders'}
              badge={onlineOrderCount > 0 && <span className="bg-red-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-full animate-pulse">{onlineOrderCount}</span>}
              onClick={() => handleNav('online-orders')}
            />
            <div className="mt-4 border-t border-gray-50 pt-2">
               <MenuItem icon={<LogOut className="text-red-500" />} label="Keluar Sesi" onClick={onLogout} />
            </div>
          </nav>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-gray-100 flex-shrink-0 bg-gray-50/50">
          <div className="flex items-start gap-3 mb-2 text-gray-500">
            <RotateCw size={14} className="mt-0.5 shrink-0" />
            <div>
              <p className="text-[11px] font-bold text-gray-800">Pembaruan Terakhir:</p>
              <p className="text-[11px]">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</p>
            </div>
          </div>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">SOTO BENING POS v1.0.0</p>
        </div>
      </div>
    </>
  )
}

function MenuItem({ icon, label, badge, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full group flex items-center justify-between px-4 py-3.5 mb-1.5 rounded-2xl transition-all duration-300 font-medium ${
        active
          ? 'bg-blue-50/50 text-[#001D3D] shadow-sm border border-blue-100 mx-2 w-[calc(100%-16px)]'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 border border-transparent mx-2 w-[calc(100%-16px)]'
      }`}
    >
      <div className="flex items-center gap-3.5">
        <div className={`p-2 rounded-xl transition-colors ${
          active ? 'bg-[#001D3D] text-white shadow-md shadow-blue-900/20' : 'bg-gray-100 text-gray-500 group-hover:bg-white group-hover:shadow-sm'
        }`}>
          {icon}
        </div>
        <span className={`tracking-wide text-[15px] ${active ? 'font-bold' : ''}`}>
          {label}
        </span>
      </div>
      {badge ? badge : (active && <ChevronRight size={18} className="text-[#001D3D]" />)}
    </button>
  )
}
