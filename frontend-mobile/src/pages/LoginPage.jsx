import React, { useState } from 'react';
import { ShoppingCart, LogIn, AlertCircle, Store, Lock, User, Eye, EyeOff } from 'lucide-react';

const API = 'http://localhost:3001';

const LoginPage = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
        
        if (data.user.role === 'admin') {
          if (window.location.port !== '3000') {
             window.location.href = 'http://localhost:3000';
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
    <div className="min-h-screen bg-[#001D3D] flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Decorative Orbs */}
      <div className="absolute top-[-10%] right-[-10%] w-[400px] h-[400px] bg-blue-500/10 rounded-full blur-[100px] animate-pulse" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[300px] h-[300px] bg-emerald-500/10 rounded-full blur-[80px]" />

      <div className="w-full max-w-md relative z-10 animate-in fade-in zoom-in-95 duration-700">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-white/10 backdrop-blur-xl border border-white/20 rounded-[2.5rem] mb-6 shadow-2xl">
            <Store size={40} className="text-white" strokeWidth={2.5} />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tighter mb-2">Soto Ambarawa</h1>
          <p className="text-blue-200/60 font-black uppercase tracking-[0.3em] text-[10px]">Premium POS System</p>
        </div>

        <div className="bg-white/95 backdrop-blur-2xl rounded-[3rem] shadow-[0_20px_50px_rgba(0,0,0,0.3)] overflow-hidden">
          <form onSubmit={handleSubmit} className="p-10 space-y-8">
            {error && (
              <div className="flex items-center gap-3 p-5 bg-rose-50 text-rose-600 rounded-[1.5rem] border border-rose-100 animate-in slide-in-from-top-2 duration-300">
                <AlertCircle size={20} className="shrink-0" />
                <p className="text-xs font-black uppercase tracking-tight leading-tight">{error}</p>
              </div>
            )}

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Username Admin</label>
                <div className="relative group">
                   <User size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-[#001D3D] transition-colors" />
                   <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: admin_pusat"
                    className="w-full pl-14 pr-5 py-5 bg-gray-50 border border-gray-100 rounded-[1.5rem] focus:bg-white focus:border-[#001D3D] outline-none transition-all font-bold text-sm"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Kata Sandi</label>
                <div className="relative group">
                   <Lock size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-[#001D3D] transition-colors" />
                   <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-14 pr-14 py-5 bg-gray-50 border border-gray-100 rounded-[1.5rem] focus:bg-white focus:border-[#001D3D] outline-none transition-all font-bold text-sm"
                    required
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-5 bg-[#001D3D] text-white rounded-[1.5rem] font-black text-sm uppercase tracking-widest shadow-2xl shadow-blue-900/20 active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-70 group"
            >
              {loading ? (
                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>Masuk Sesi</span>
                  <LogIn size={20} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>
          
          <div className="px-10 py-6 bg-gray-50/50 text-center border-t border-gray-100">
            <p className="text-gray-300 text-[10px] font-black uppercase tracking-[0.3em]">Operational Security Level 1</p>
          </div>
        </div>
        
        <div className="mt-10 text-center">
           <p className="text-blue-200/30 text-[9px] font-black uppercase tracking-[0.4em]">© 2024 SOTO AMBARAWA DIGITAL SYSTEM</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
