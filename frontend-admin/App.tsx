import React, { useState, useCallback, useEffect } from 'react';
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
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserInfo | null>(null);
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(true);

  // Auto-close sidebar on mobile on initial load
  useEffect(() => {
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, []);

  // Check for existing session on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        setCurrentUser(user);
        setIsAuthenticated(true);
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
  }, []);

  const handleLogin = useCallback((token: string, user: UserInfo) => {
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
          username={currentUser?.username || ''}
          role={currentUser?.role || ''}
        />
        <main className="flex-1 p-4 md:p-8 lg:p-10 max-w-7xl mx-auto w-full">
          <PageComponent />
        </main>
      </div>
    </div>
  );
};

export default App;