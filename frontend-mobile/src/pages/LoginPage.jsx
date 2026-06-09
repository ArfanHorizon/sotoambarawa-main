import React, { useState } from 'react';
import { ShoppingCart, LogIn, AlertCircle } from 'lucide-react';

const _rawApi = import.meta.env.VITE_API_URL || 'https://soto-backend.vercel.app';
const API = (_rawApi.startsWith('http') ? _rawApi : `https://${_rawApi}`).replace(/\/$/, '');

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
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden">
        <div className="bg-[#16a34a] p-8 text-center text-white">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 rounded-2xl mb-4">
            <ShoppingCart size={32} />
          </div>
          <h1 className="text-2xl font-bold">Soto Bening POS</h1>
          <p className="opacity-80">Silakan login untuk mulai bertransaksi</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {error && (
            <div className="flex items-center gap-3 p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 animate-shake">
              <AlertCircle size={20} className="shrink-0" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-700 ml-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-[#16a34a] focus:border-transparent outline-none transition-all"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-700 ml-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-[#16a34a] focus:border-transparent outline-none transition-all"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-[#16a34a] text-white rounded-2xl font-bold shadow-lg shadow-green-200 hover:bg-[#15803d] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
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
        
        <div className="p-6 bg-gray-50 text-center border-t border-gray-100">
          <p className="text-gray-400 text-xs font-medium">Soto Bening Ambarawa POS v1.0</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
