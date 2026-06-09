import React from 'react';
import type { Page } from '../App';
import { LayoutDashboard, Receipt, BookOpen, CircleDollarSign, Users, UserCog, Store, LogOut, ChevronRight, Settings, ShoppingBag } from 'lucide-react';

interface SidebarProps {
  currentPage: Page;
  setCurrentPage: (page: Page) => void;
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
  userRole: string;
}

const Sidebar: React.FC<SidebarProps> = ({ currentPage, setCurrentPage, isOpen, setOpen, userRole }) => {
  const isAdmin = userRole === 'admin';

  const handleNavigation = (page: Page) => {
    setCurrentPage(page);
    if (window.innerWidth < 768) {
      setOpen(false);
    }
  };

  const NavItem: React.FC<{ label: string; page: Page; icon: React.ReactNode }> = ({ icon, label, page }) => {
    const isActive = currentPage === page;
    return (
      <button
        onClick={() => handleNavigation(page)}
        className={`w-full group flex items-center justify-between px-4 py-3.5 mb-1.5 rounded-2xl transition-all duration-300 font-medium ${
          isActive
            ? 'bg-gradient-to-r from-emerald-500/20 to-teal-500/10 text-emerald-700 shadow-sm border border-emerald-500/20'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 border border-transparent'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className={`p-2 rounded-xl transition-colors ${
            isActive ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-md shadow-emerald-500/30' : 'bg-gray-100 text-gray-500 group-hover:bg-white group-hover:shadow-sm'
          }`}>
            {icon}
          </div>
          <span className={`tracking-wide text-[15px] ${isActive ? 'font-bold' : ''}`}>{label}</span>
        </div>
        {isActive && <ChevronRight size={18} className="text-emerald-500" />}
      </button>
    );
  };

  return (
    <>
      <aside
        className={`fixed top-0 left-0 z-40 w-[280px] h-screen transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] ${
          isOpen ? 'translate-x-0 opacity-100' : '-translate-x-full opacity-0'
        } bg-white/90 backdrop-blur-xl border-r border-white/50 shadow-[0_0_40px_rgba(0,0,0,0.05)]`}
        aria-label="Sidebar"
      >
        <div className="h-full flex flex-col">
          {/* Logo Section */}
          <div className="flex items-center gap-4 px-6 pt-8 pb-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30 ring-4 ring-emerald-500/10">
              <Store size={26} strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-xl font-black bg-gradient-to-r from-emerald-700 to-teal-700 bg-clip-text text-transparent tracking-tight">Soto Bening</h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <p className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">{userRole}</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-4 overflow-y-auto space-y-1">
            <NavItem icon={<LayoutDashboard size={20} />} label="Beranda" page="dashboard" />
            <NavItem icon={<ShoppingBag size={20} />} label="Pesanan Online" page="online-orders" />
            <NavItem icon={<Receipt size={20} />} label="Riwayat Transaksi" page="transactions" />
            
            {isAdmin && (
              <div className="mt-8 mb-4">
                <div className="px-4 flex items-center gap-3 mb-2">
                  <div className="h-px bg-gray-200 flex-1"></div>
                  <h3 className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Manajemen</h3>
                  <div className="h-px bg-gray-200 flex-1"></div>
                </div>
                <NavItem icon={<Users size={20} />} label="Database Pelanggan" page="customers" />
                <NavItem icon={<BookOpen size={20} />} label="Kelola Produk" page="menu" />
                <NavItem icon={<CircleDollarSign size={20} />} label="Kelola Pengeluaran" page="expenses" />
                <NavItem icon={<UserCog size={20} />} label="Kelola Akun" page="users" />
                <NavItem icon={<Settings size={20} />} label="Pengaturan Toko" page="settings" />
              </div>
            )}
          </nav>

          {/* Footer */}
          <div className="p-6 bg-gradient-to-b from-transparent to-gray-50/80">
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl p-4 border border-emerald-100/50">
              <p className="text-xs font-medium text-emerald-800/70 mb-1">POS Admin Dashboard</p>
              <p className="text-[10px] text-emerald-600/60 font-semibold">Version 2.0 • Pro Edition</p>
            </div>
          </div>
        </div>
      </aside>
      
      {/* Mobile Overlay */}
      <div 
        className={`fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-30 md:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} 
        onClick={() => setOpen(false)}
      />
    </>
  );
};

export default Sidebar;