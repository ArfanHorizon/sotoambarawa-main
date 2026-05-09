import React, { useState, useRef, useEffect } from 'react';
import MenuIcon from './icons/MenuIcon';
import UsersIcon from './icons/UsersIcon';
import LogOutIcon from './icons/LogOutIcon';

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
    <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
      <div className="container flex items-center justify-between h-16 px-4 md:px-6 lg:px-8 mx-auto">
        <div className="flex items-center">
          <button
            className="p-1 -ml-1 mr-3 rounded-md md:hidden text-gray-600 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500"
            onClick={toggleSidebar}
            aria-label="Menu"
          >
            <MenuIcon className="w-6 h-6" />
          </button>
          <h1 className="text-xl md:text-2xl font-semibold text-gray-800">{pageTitle}</h1>
        </div>
        
        <div className="relative" ref={dropdownRef}>
          <button onClick={() => setDropdownOpen(prev => !prev)} className="flex items-center space-x-2 p-2 rounded-full hover:bg-gray-100">
            <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
              <UsersIcon className="w-4 h-4 text-green-700"/>
            </div>
            <div className="hidden sm:block text-left">
              <span className="text-sm font-medium text-gray-700 block leading-tight">{username}</span>
              <span className="text-[10px] text-gray-400 uppercase font-bold">{role}</span>
            </div>
          </button>
          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl border border-gray-200 py-1 z-50">
              <div className="px-4 py-2 border-b border-gray-100 sm:hidden">
                <p className="text-sm font-medium text-gray-800">{username}</p>
                <p className="text-xs text-gray-400 uppercase">{role}</p>
              </div>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  onLogout();
                }}
                className="flex items-center px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <LogOutIcon className="w-4 h-4 mr-3"/>
                Logout
              </a>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;