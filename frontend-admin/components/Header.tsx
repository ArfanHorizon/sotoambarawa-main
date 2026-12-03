import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Menu, UserCircle2, LogOut, ChevronDown, Bell, AlertTriangle, ShoppingBag, RefreshCw, CheckCircle2 } from 'lucide-react';
import { fetchWithAuth } from '../api';
import type { Page } from '../App';

interface HeaderProps {
  toggleSidebar: () => void;
  pageTitle: string;
  onLogout: () => void;
  onNavigate?: (page: Page) => void;
  username: string;
  role: string;
}

interface StockAlertItem {
  id_stock_alert: number;
  id_menu: number;
  triggeredStock: number;
  channel: string;
  status: string;
  createdAt: string;
  menu?: { name: string };
}

interface PendingOrderItem {
  id_transaction: number;
  orderNo?: string;
  customerName?: string;
  totalAmount: number;
  status: string;
  createdAt: string;
}

const Header: React.FC<HeaderProps> = ({ toggleSidebar, pageTitle, onLogout, onNavigate, username, role }) => {
  const [isDropdownOpen, setDropdownOpen] = useState(false);
  const [isNotifOpen, setNotifOpen] = useState(false);
  const [loadingNotif, setLoadingNotif] = useState(false);
  const [stockAlerts, setStockAlerts] = useState<StockAlertItem[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    setLoadingNotif(true);
    try {
      const [ordersRes, alertsRes] = await Promise.all([
        fetchWithAuth('/api/online-orders/pending'),
        fetchWithAuth('/api/alerts/history')
      ]);
      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setPendingOrders(Array.isArray(ordersData) ? ordersData : []);
      }
      if (alertsRes.ok) {
        const alertsData = await alertsRes.json();
        setStockAlerts(Array.isArray(alertsData) ? alertsData.slice(0, 10) : []);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setLoadingNotif(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggleNotif = () => {
    const next = !isNotifOpen;
    setNotifOpen(next);
    setDropdownOpen(false);
    if (next) {
      fetchNotifications();
    }
  };

  const totalBadge = pendingOrders.length + stockAlerts.length;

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
          {/* Notification Bell Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={handleToggleNotif}
              aria-label="Notifikasi"
              className={`p-2.5 rounded-full bg-white shadow-sm border transition-all relative ${
                isNotifOpen
                  ? 'text-emerald-600 border-emerald-200 ring-2 ring-emerald-100'
                  : 'text-gray-500 hover:text-emerald-600 border-gray-100'
              }`}
            >
              <Bell size={20} />
              {totalBadge > 0 && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
              )}
            </button>

            <div
              className={`absolute right-0 mt-3 w-80 sm:w-96 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-gray-100 z-50 transform transition-all duration-200 origin-top-right overflow-hidden ${
                isNotifOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0 pointer-events-none'
              }`}
            >
              <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Notifikasi Sistem</h3>
                  <p className="text-[11px] text-gray-500">
                    {pendingOrders.length} pesanan online • {stockAlerts.length} peringatan stok
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchNotifications}
                  disabled={loadingNotif}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-emerald-600 hover:bg-white transition-colors"
                  title="Muat ulang notifikasi"
                >
                  <RefreshCw size={15} className={loadingNotif ? 'animate-spin' : ''} />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                {loadingNotif && totalBadge === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-400">Memuat notifikasi...</div>
                ) : totalBadge === 0 ? (
                  <div className="p-6 text-center">
                    <CheckCircle2 size={28} className="mx-auto text-emerald-500 mb-2 opacity-70" />
                    <p className="text-xs font-semibold text-gray-600">Tidak ada notifikasi baru</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">Pesanan online & peringatan stok akan muncul di sini.</p>
                  </div>
                ) : (
                  <>
                    {pendingOrders.map((order) => (
                      <button
                        key={`order-${order.id_transaction}`}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate?.('online-orders');
                        }}
                        className="w-full text-left px-5 py-3 hover:bg-emerald-50/50 transition-colors flex items-start gap-3"
                      >
                        <div className="p-2 rounded-xl bg-blue-50 text-blue-600 shrink-0 mt-0.5">
                          <ShoppingBag size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-gray-800 truncate">
                            Pesanan Online {order.orderNo || `#${order.id_transaction}`}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate">
                            {order.customerName || 'Pelanggan'} • Rp{Number(order.totalAmount || 0).toLocaleString('id-ID')}
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {new Date(order.createdAt).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </button>
                    ))}

                    {stockAlerts.map((alert) => (
                      <button
                        key={`alert-${alert.id_stock_alert}`}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate?.('menu');
                        }}
                        className="w-full text-left px-5 py-3 hover:bg-amber-50/50 transition-colors flex items-start gap-3"
                      >
                        <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${alert.triggeredStock <= 0 ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
                          <AlertTriangle size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-gray-800 truncate">
                            {alert.triggeredStock <= 0 ? 'Stok Habis' : 'Stok Menipis'}: {alert.menu?.name || `Menu #${alert.id_menu}`}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            Sisa stok: <span className="font-bold text-gray-700">{alert.triggeredStock}</span> porsi
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {new Date(alert.createdAt).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
          
          <div className="relative" ref={dropdownRef}>
            <button 
              onClick={() => {
                setDropdownOpen(prev => !prev);
                setNotifOpen(false);
              }} 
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