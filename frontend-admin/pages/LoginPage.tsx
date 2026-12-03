import React, { useState } from 'react';
import { LogIn, AlertCircle } from 'lucide-react';
import { API_URL } from '../constants';

interface LoginPageProps {
  onLogin: (token: string, user: { id_user: number; username: string; role: string }) => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Masukkan username dan password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login gagal. Periksa username dan password.');
        return;
      }

      // Check role strictly: cashier is NOT allowed to login to admin dashboard
      if (data.user.role !== 'admin') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setError('Akses Ditolak: Akun kasir tidak dapat login ke Dashboard Admin. Dashboard ini khusus untuk Administrator.');
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

      onLogin(data.token, data.user);
    } catch (err) {
      setError('Gagal menghubungkan ke server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden">
        <div className="bg-[#001D3D] p-6 sm:p-8 text-center text-white">
          <div className="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 bg-white/10 rounded-2xl mb-4 p-2 backdrop-blur-sm">
            <img
              src="/logo.png"
              alt="Logo SBA"
              className="w-full h-full object-contain"
              onError={(e) => {
                const img = e.currentTarget;
                img.onerror = null;
                img.src =
                  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='9' cy='21' r='1'%3E%3C/circle%3E%3Ccircle cx='20' cy='21' r='1'%3E%3C/circle%3E%3Cpath d='M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6'%3E%3C/path%3E%3C/svg%3E";
              }}
            />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold">Soto Bening Ambarawa</h1>
          <p className="text-xs sm:text-sm opacity-80 mt-1">Silakan login untuk mengelola dashboard admin</p>
        </div>

        <form onSubmit={handleLogin} className="p-6 sm:p-8 space-y-4 sm:space-y-6">
          {error && (
            <div className="flex items-center gap-3 p-3.5 sm:p-4 bg-red-50 text-red-700 rounded-xl border border-red-100">
              <AlertCircle size={20} className="shrink-0" />
              <p className="text-xs sm:text-sm font-medium">{error}</p>
            </div>
          )}

          <div className="space-y-1.5 sm:space-y-2">
            <label htmlFor="username" className="block text-xs sm:text-sm font-bold text-gray-700 ml-1">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username admin"
              className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-[#001D3D] focus:border-transparent outline-none transition-all text-sm sm:text-base text-gray-800"
              required
            />
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <label htmlFor="password" className="block text-xs sm:text-sm font-bold text-gray-700 ml-1">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-[#001D3D] focus:border-transparent outline-none transition-all text-sm sm:text-base text-gray-800"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 sm:py-4 bg-[#001D3D] text-white rounded-2xl font-bold shadow-lg shadow-blue-900/20 hover:bg-black active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70 text-sm sm:text-base"
          >
            {loading ? (
              <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <>
                <LogIn size={20} />
                Masuk Sekarang
              </>
            )}
          </button>
        </form>

        <div className="p-4 sm:p-6 bg-gray-50 text-center border-t border-gray-100">
          <p className="text-gray-400 text-xs font-medium">Soto Bening Ambarawa Admin POS v1.0</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;