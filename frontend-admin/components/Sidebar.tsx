import React, { useState, useEffect } from 'react';
import type { Page } from '../App';
import DashboardIcon from './icons/DashboardIcon';
import BookOpenIcon from './icons/BookOpenIcon';
import DollarSignIcon from './icons/DollarSignIcon';
import UsersIcon from './icons/UsersIcon';
import ClipboardListIcon from './icons/ClipboardListIcon';
import BowlIcon from './icons/BowlIcon';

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

  const NavItem: React.FC<{ label: string; page: Page; icon?: React.ReactNode }> = ({ icon, label, page }) => {
    const isActive = currentPage === page;
    return (
      <a
        href="#"
        onClick={(e) => { e.preventDefault(); handleNavigation(page); }}
        className={`flex items-center text-sm font-medium transition-colors duration-200 relative px-4 py-2.5 ${
          isActive ? 'bg-gray-700 text-white' : 'text-gray-400 hover:bg-gray-700 hover:text-white'
        }`}
      >
        {isActive && <span className="absolute left-0 top-0 h-full w-1 bg-green-500" aria-hidden="true"></span>}
        {icon && <span className={isActive ? 'text-white' : 'text-gray-400'}>{icon}</span>}
        <span className={icon ? 'ml-3' : ''}>{label}</span>
      </a>
    );
  };

  return (
    <>
      <aside
        className={`fixed top-0 left-0 z-40 w-64 h-screen transition-transform ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 bg-gray-800 text-white`}
        aria-label="Sidebar"
      >
        <div className="h-full flex flex-col">
          <div className="flex items-center p-4 border-b border-gray-700">
            <BowlIcon className="w-8 h-8 text-green-400" />
            <div className="ml-3">
              <p className="text-sm font-semibold">Soto Bening</p>
              <p className="text-xs text-gray-400 capitalize">{userRole}</p>
            </div>
          </div>
          <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
            <NavItem icon={<DashboardIcon className="w-5 h-5" />} label="Beranda" page="dashboard" />
            <NavItem icon={<ClipboardListIcon className="w-5 h-5" />} label="Riwayat Transaksi" page="transactions" />
            
            {isAdmin && (
              <>
                <h3 className="px-4 pt-6 pb-2 text-xs font-bold uppercase text-gray-500">Kelola</h3>
                <NavItem icon={<BookOpenIcon className="w-5 h-5" />} label="Kelola Produk" page="menu" />
                <NavItem icon={<DollarSignIcon className="w-5 h-5" />} label="Kelola Pengeluaran" page="expenses" />
                <NavItem icon={<UsersIcon className="w-5 h-5" />} label="Kelola Akun" page="users" />
              </>
            )}
          </nav>
          <div className="p-4 border-t border-gray-700">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Admin Dashboard v1.0</p>
          </div>
        </div>
      </aside>
      {isOpen && <div className="fixed inset-0 bg-black opacity-50 z-30 md:hidden" onClick={() => setOpen(false)}></div>}
    </>
  );
};

export default Sidebar;