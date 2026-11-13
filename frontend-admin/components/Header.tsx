import React, { useState, useRef, useEffect } from 'react';
import { Menu, UserCircle2, LogOut, ChevronDown, Bell } from 'lucide-react';

interface HeaderProps {
  toggleSidebar: () => void;
  pageTitle: string;
  onLogout: () => void;
  username: string;
  role: string;
}

const Header: React.FC<HeaderProps> = ({ toggleSidebar, pageTitle, onLogout, username, role }) => {
  const [isDropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-20 backdrop-blur-xl bg-white/70 border-b border-white/50 shadow-[0_4px_30px_rgba(0,0,0,0.02)]">
      <div className="flex items-center justify-between h-16 sm:h-20 px-4 sm:px-6 lg:px-10 mx-auto">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button
            className="p-2 -ml-2 rounded-xl text-gray-500 hover:bg-white hover:text-emerald-600 hover:shadow-sm transition-all focus:outline-none shrink-0"
            onClick={toggleSidebar}
            aria-label="Menu"
          >
            <Menu size={22} className="sm:w-6 sm:h-6" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent tracking-tight truncate max-w-[180px] sm:max-w-none">{pageTitle}</h1>
            <p className="text-xs font-medium text-gray-400 mt-0.5 hidden sm:block">Overview & Manajemen Sistem POS</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <button className="p-2.5 rounded-full bg-white text-gray-500 hover:text-emerald-600 shadow-sm border border-gray-100 transition-all relative">
            <Bell size={20} />
            <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
          </button>
          
          <div className="relative" ref={dropdownRef}>
            <button 
              onClick={() => setDropdownOpen(prev => !prev)} 
              className="flex items-center gap-3 p-1.5 pr-3 rounded-full hover:bg-white border border-transparent hover:border-gray-100 hover:shadow-sm transition-all group"
            >
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center border-2 border-white shadow-inner">
                <UserCircle2 size={24} className="text-emerald-600" />
              </div>
              <div className="hidden sm:block text-left mr-1">
                <span className="text-sm font-bold text-gray-800 block leading-tight">{username}</span>
                <span className="text-[10px] text-emerald-600 uppercase font-bold tracking-wider">{role}</span>
              </div>
              <ChevronDown size={16} className={`text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            
            {/* Dropdown Menu */}
            <div className={`absolute right-0 mt-3 w-56 bg-white/90 backdrop-blur-xl rounded-2xl shadow-xl border border-white/50 py-2 z-50 transform transition-all duration-200 origin-top-right ${isDropdownOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0 pointer-events-none'}`}>
              <div className="px-5 py-3 border-b border-gray-100/50 sm:hidden">
                <p className="text-sm font-bold text-gray-800">{username}</p>
                <p className="text-xs text-emerald-600 uppercase font-bold mt-0.5">{role}</p>
              </div>
              
              <div className="px-3 py-2">
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    onLogout();
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl transition-colors"
                >
                  <LogOut size={18} />
                  Keluar dari Sistem
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;