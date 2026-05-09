import {
  X,
  ChevronRight,
  Calculator,
  FileText,
  SlidersHorizontal,
  Store,
  Users,
  ShoppingBag,
  RotateCw,
  User as UserIcon,
  LogOut,
  LayoutDashboard
} from 'lucide-react'

export default function Sidebar({ isOpen, onClose, onNavigate, currentView, onlineOrderCount = 0, onLogout, username }) {
  const handleNav = (view) => {
    if (onNavigate) onNavigate(view)
    onClose()
  }

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-[300] backdrop-blur-sm transition-opacity animate-in fade-in duration-300"
          onClick={onClose}
        />
      )}

      {/* Drawer */}
      <div
        className={`fixed inset-y-0 left-0 w-[300px] bg-white z-[310] shadow-[10px_0_40px_rgba(0,0,0,0.1)] transform transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] flex flex-col shrink-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header Section */}
        <div className="p-8 pb-6 shrink-0 relative bg-gradient-to-br from-[#001D3D] to-[#003566] text-white overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2" />
          
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-2 text-white/60 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl transition-all"
            aria-label="Tutup sidebar"
          >
            <X size={18} />
          </button>

          <div className="relative z-10">
             <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 bg-white rounded-xl flex items-center justify-center text-[#001D3D] shadow-lg">
                   <Store size={18} strokeWidth={3} />
                </div>
                <h2 className="font-black text-sm uppercase tracking-[0.2em] opacity-80">Soto Ambarawa</h2>
             </div>

             <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 backdrop-blur-md shadow-inner">
                  <UserIcon size={24} className="text-blue-200" strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-widest text-blue-200 mb-0.5">Administrator</p>
                  <h3 className="font-black text-lg leading-tight truncate">{username || 'Kasir'}</h3>
                </div>
             </div>
          </div>
        </div>

        {/* Menu Items */}
        <div className="flex-1 overflow-y-auto py-6 no-scrollbar">
          <div className="px-4 space-y-1.5">
            <p className="px-4 mb-3 text-[10px] font-black text-gray-300 uppercase tracking-[0.3em]">Menu Utama</p>
            
            <MenuItem 
              icon={<LayoutDashboard />} 
              label="Katalog Kasir" 
              active={currentView === 'main'} 
              onClick={() => handleNav('main')} 
            />
            <MenuItem 
              icon={<FileText />} 
              label="Riwayat Transaksi" 
              active={currentView === 'history'} 
              onClick={() => handleNav('history')} 
            />
            <MenuItem 
              icon={<SlidersHorizontal />} 
              label="Manajemen Menu" 
              active={currentView === 'products'} 
              onClick={() => handleNav('products')} 
            />
            
            <p className="px-4 mt-8 mb-3 text-[10px] font-black text-gray-300 uppercase tracking-[0.3em]">Operasional</p>
            
            <MenuItem 
              icon={<Users />} 
              label="Data Pelanggan" 
              active={currentView === 'customers'} 
              onClick={() => handleNav('customers')} 
            />
            <MenuItem
              icon={<ShoppingBag />}
              label="Toko Online"
              active={currentView === 'online-orders'}
              badge={onlineOrderCount > 0 && onlineOrderCount}
              onClick={() => handleNav('online-orders')}
            />
            <MenuItem 
              icon={<Store />} 
              label="Kelola Cabang" 
              active={currentView === 'store'} 
              onClick={() => handleNav('store')} 
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 mt-auto border-t border-gray-50 bg-gray-50/30">
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-4 p-4 rounded-2xl text-rose-500 hover:bg-rose-50 transition-all font-black text-xs uppercase tracking-widest"
          >
            <LogOut size={18} />
            Keluar Aplikasi
          </button>
          
          <div className="mt-6 flex items-center justify-between px-2">
            <div className="flex flex-col">
               <span className="text-[9px] font-black text-gray-300 uppercase tracking-widest">Versi Aplikasi</span>
               <span className="text-[10px] font-bold text-gray-400">1.0.0-Premium</span>
            </div>
            <RotateCw size={14} className="text-gray-200" />
          </div>
        </div>
      </div>
    </>
  )
}

function MenuItem({ icon, label, badge, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-between p-4 rounded-2xl transition-all w-full text-left group ${
        active 
          ? 'bg-[#001D3D] text-white shadow-xl shadow-blue-900/20' 
          : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
      }`}
    >
      <div className="flex items-center gap-4">
        <div className={`shrink-0 transition-transform group-active:scale-90 ${active ? 'text-blue-200' : 'text-gray-300 group-hover:text-[#001D3D]'}`}>
          {icon}
        </div>
        <span className={`text-[13px] tracking-tight ${active ? 'font-black' : 'font-bold'}`}>
          {label}
        </span>
      </div>
      
      {badge ? (
        <span className={`min-w-[20px] h-5 flex items-center justify-center text-[10px] font-black rounded-lg px-1.5 ${
          active ? 'bg-white/20 text-white' : 'bg-rose-500 text-white shadow-lg shadow-rose-500/20 animate-pulse'
        }`}>
          {badge}
        </span>
      ) : (
        <ChevronRight size={14} className={`transition-all ${active ? 'text-white opacity-40' : 'text-gray-200 opacity-0 group-hover:opacity-100'}`} />
      )}
    </button>
  )
}
