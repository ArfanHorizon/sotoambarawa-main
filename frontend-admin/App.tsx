import React, { useState, useCallback, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import DashboardPage from './pages/DashboardPage';
import MenuPage from './pages/MenuPage';
import TransactionsPage from './pages/TransactionsPage';
import ExpensesPage from './pages/ExpensesPage';
import UsersPage from './pages/UsersPage';
import LoginPage from './pages/LoginPage';
import CustomersPage from './pages/CustomersPage';
import SettingsPage from './pages/SettingsPage';
import OnlineOrdersPage from './pages/OnlineOrdersPage';
import { isTokenExpired } from './api';

export type Page = 
  'dashboard' | 
  'menu' | 
  'expenses' | 
  'users' | 
  'transactions' |
  'customers' |
  'settings' |
  'online-orders' |
  'coming-soon';

const ComingSoonComponent: React.FC = () => (
    <div className="flex items-center justify-center h-96 bg-white/50 backdrop-blur-sm rounded-3xl border border-white shadow-sm">
        <div className="text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🚧</span>
            </div>
            <p className="text-lg font-semibold text-gray-700">Modul Segera Hadir</p>
            <p className="text-sm text-gray-500 mt-1">Fitur ini sedang dalam tahap pengembangan.</p>
        </div>
    </div>
);

const pageConfig: Record<Page, { component: React.FC<any>, title: string }> = {
    dashboard: { component: DashboardPage, title: 'Dashboard Analytics' },
    menu: { component: MenuPage, title: 'Katalog Produk & Stok' },
    transactions: { component: TransactionsPage, title: 'Riwayat & Refund Transaksi' },
    expenses: { component: ExpensesPage, title: 'Catatan Pengeluaran' },
    users: { component: UsersPage, title: 'Manajemen Akses & Karyawan' },
    customers: { component: CustomersPage, title: 'Database Pelanggan (CRM)' },
    settings: { component: SettingsPage, title: 'Pengaturan Toko' },
    'online-orders': { component: OnlineOrdersPage, title: 'Manajemen Pesanan Online' },
    'coming-soon': { component: ComingSoonComponent, title: 'Segera Hadir' }
};

interface UserInfo {
  id_user: number;
  username: string;
  role: string;
}

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(localStorage.getItem('token') && localStorage.getItem('user'));
  });
  const [currentUser, setCurrentUser] = useState<UserInfo | null>(() => {
    try { return JSON.parse(localStorage.getItem('user') || ''); } catch { return null; }
  });
  const [currentPage, setCurrentPage] = useState<Page>(() => {
    const p = new URLSearchParams(window.location.search).get('page');
    if (p && pageConfig[p as Page]) return p as Page;
    return 'dashboard';
  });
  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [showExitModal, setShowExitModal] = useState<boolean>(false);
  const pageHistoryRef = useRef<Page[]>(['dashboard']);
  const currentPageRef = useRef<Page>(currentPage);
  const isPoppingRef = useRef<boolean>(false);
  const allowExitRef = useRef<boolean>(false);

  // PWA Back Button Handler: kembali ke halaman sebelumnya & konfirmasi keluar di dashboard
  useEffect(() => {
    const prev = currentPageRef.current;
    currentPageRef.current = currentPage;
    if (!isAuthenticated) return;
    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      return;
    }
    if (prev !== currentPage) {
      pageHistoryRef.current.push(currentPage);
      window.history.pushState({ pwaPage: currentPage }, '', window.location.href);
    }
  }, [currentPage, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    window.history.replaceState({ pwaRoot: true, pwaPage: 'dashboard' }, '', window.location.href);
    window.history.pushState({ pwaGuard: true, pwaPage: 'dashboard' }, '', window.location.href);

    const handlePopState = () => {
      if (allowExitRef.current) return;
      if (currentPageRef.current !== 'dashboard') {
        const stack = pageHistoryRef.current;
        if (stack.length > 1) stack.pop();
        const prevPage = stack[stack.length - 1] || 'dashboard';
        isPoppingRef.current = true;
        setCurrentPage(prevPage);
        if (prevPage === 'dashboard') {
          window.history.pushState({ pwaGuard: true, pwaPage: 'dashboard' }, '', window.location.href);
        }
      } else {
        window.history.pushState({ pwaGuard: true, pwaPage: 'dashboard' }, '', window.location.href);
        setShowExitModal(true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAuthenticated]);

  // Auto-close sidebar on mobile on initial load
  useEffect(() => {
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, []);

  // Query parameter navigation
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('page');
    if (p && pageConfig[p as Page]) {
      setCurrentPage(p as Page);
    }
  }, []);

  // Check for existing session on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (token && userStr) {
      if (isTokenExpired(token)) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setIsAuthenticated(false);
        setCurrentUser(null);
        return;
      }
      try {
        const user = JSON.parse(userStr);
        // Strictly allow only admin users into dashboard
        if (user.role !== 'admin') {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setIsAuthenticated(false);
          setCurrentUser(null);
          return;
        }
        setCurrentUser(user);
        setIsAuthenticated(true);
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setIsAuthenticated(false);
        setCurrentUser(null);
      }
    } else {
      setIsAuthenticated(false);
      setCurrentUser(null);
    }
  }, []);

  // Listen for admin session expiration
  useEffect(() => {
    const handleExpired = () => {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setIsAuthenticated(false);
      setCurrentUser(null);
    };
    window.addEventListener('admin:session-expired', handleExpired);
    return () => window.removeEventListener('admin:session-expired', handleExpired);
  }, []);

  const handleLogin = useCallback((token: string, user: UserInfo) => {
    if (user.role !== 'admin') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setIsAuthenticated(false);
      setCurrentUser(null);
      return;
    }
    setCurrentUser(user);
    setIsAuthenticated(true);
    setCurrentPage('dashboard');
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    } else {
      setSidebarOpen(true);
    }
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setIsAuthenticated(false);
    setCurrentUser(null);
  }, []);
  
  const PageComponent = pageConfig[currentPage]?.component || ComingSoonComponent;

  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-gray-800 font-sans selection:bg-emerald-200">
      <Sidebar 
        currentPage={currentPage} 
        setCurrentPage={setCurrentPage} 
        isOpen={isSidebarOpen} 
        setOpen={setSidebarOpen}
        userRole={currentUser?.role || 'cashier'}
      />
      <div className={`transition-all duration-300 min-h-screen flex flex-col ${isSidebarOpen ? 'md:ml-[280px]' : 'md:ml-0'}`}>
        <Header 
          pageTitle={pageConfig[currentPage]?.title || 'Dashboard Analytics'}
          toggleSidebar={() => setSidebarOpen(!isSidebarOpen)} 
          onLogout={handleLogout}
          onNavigate={setCurrentPage}
          username={currentUser?.username || ''}
          role={currentUser?.role || ''}
        />
        <main className="flex-1 p-4 md:p-8 lg:p-10 max-w-7xl mx-auto w-full">
          <PageComponent />
        </main>
      </div>

      {/* PWA Exit Confirmation Modal */}
      {showExitModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setShowExitModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-gray-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-gray-900">Keluar dari Aplikasi?</h3>
            <p className="text-sm text-gray-600">
              Apakah Anda yakin ingin keluar dari Admin Dashboard Soto Bening Ambarawa?
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                Tidak
              </button>
              <button
                type="button"
                onClick={() => {
                  allowExitRef.current = true;
                  setShowExitModal(false);
                  window.history.go(-2);
                }}
                className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition-colors"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;