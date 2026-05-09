import React, { useState, useCallback, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import DashboardPage from './pages/DashboardPage';
import MenuPage from './pages/MenuPage';
import TransactionsPage from './pages/TransactionsPage';
import ExpensesPage from './pages/ExpensesPage';
import UsersPage from './pages/UsersPage';
import LoginPage from './pages/LoginPage';

export type Page = 
  'dashboard' | 
  'menu' | 
  'expenses' | 
  'users' | 
  'transactions' |
  'customers' |
  'online-orders' |
  'coming-soon';

const ComingSoonComponent: React.FC = () => (
    <div className="flex items-center justify-center h-96 bg-white rounded-lg border border-gray-200">
        <p className="text-lg text-gray-500">Halaman ini akan segera tersedia.</p>
    </div>
);

const pageConfig: Record<Page, { component: React.FC<any>, title: string }> = {
    dashboard: { component: DashboardPage, title: 'Beranda' },
    menu: { component: MenuPage, title: 'Kelola Produk' },
    transactions: { component: TransactionsPage, title: 'Riwayat Transaksi' },
    expenses: { component: ExpensesPage, title: 'Kelola Pengeluaran' },
    users: { component: UsersPage, title: 'Kelola Akun' },
    customers: { component: ComingSoonComponent, title: 'Pelanggan' },
    'online-orders': { component: ComingSoonComponent, title: 'Pesanan Online' },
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
  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(false);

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
    <div className="min-h-screen bg-gray-100 text-gray-800">
      <Sidebar 
        currentPage={currentPage} 
        setCurrentPage={setCurrentPage} 
        isOpen={isSidebarOpen} 
        setOpen={setSidebarOpen}
        userRole={currentUser?.role || 'cashier'}
      />
      <div className="md:ml-64 transition-all duration-300">
        <Header 
          pageTitle={pageConfig[currentPage]?.title || 'Dashboard'}
          toggleSidebar={() => setSidebarOpen(!isSidebarOpen)} 
          onLogout={handleLogout}
          username={currentUser?.username || ''}
          role={currentUser?.role || ''}
        />
        <main className="p-4 md:p-6 lg:p-8">
          <PageComponent />
        </main>
      </div>
    </div>
  );
};

export default App;