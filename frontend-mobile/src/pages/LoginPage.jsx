import React, { useState } from 'react';
import { ShoppingCart, LogIn, AlertCircle } from 'lucide-react';

import { API } from '../utils/api';

const LoginPage = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        // Redirect logic
        if (data.user.role === 'admin') {
          // If admin logs into cashier app, they can stay or be redirected. 
          // User asked for "if admin directed to admin feature"
          if (window.location.port !== '3000') {
             window.location.href = 'https://soto-admin-gamma.vercel.app';
             return;
          }
        }
        
        onLogin(data.user);
      } else {
        setError(data.error || 'Login gagal. Cek kembali username & password.');
      }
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
            <img src="/logo.png" alt="Logo SBA" className="w-full h-full object-contain" onError={(e) => { e.target.onerror = null; e.target.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='9' cy='21' r='1'%3E%3C/circle%3E%3Ccircle cx='20' cy='21' r='1'%3E%3C/circle%3E%3Cpath d='M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6'%3E%3C/path%3E%3C/svg%3E" }} />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold">Soto Bening Ambarawa</h1>
          <p className="text-xs sm:text-sm opacity-80 mt-1">Silakan login untuk mulai bertransaksi</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4 sm:space-y-6">
          {error && (
            <div className="flex items-center gap-3 p-3.5 sm:p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 animate-shake">
              <AlertCircle size={20} className="shrink-0" />
              <p className="text-xs sm:text-sm font-medium">{error}</p>
            </div>
          )}

          <div className="space-y-1.5 sm:space-y-2">
            <label className="text-xs sm:text-sm font-bold text-gray-700 ml-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-[#001D3D] focus:border-transparent outline-none transition-all text-sm sm:text-base"
              required
            />
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <label className="text-xs sm:text-sm font-bold text-gray-700 ml-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-[#001D3D] focus:border-transparent outline-none transition-all text-sm sm:text-base"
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
          <p className="text-gray-400 text-xs font-medium">Soto Bening Ambarawa POS v1.0</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
