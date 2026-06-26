import React, { useState, useEffect } from 'react';
import { API_URL } from '../constants';
import { Save, Store, Mail, Phone, MessageCircle, Info, BellRing } from 'lucide-react';

const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<Record<string, string>>({
    owner_email: '',
    owner_whatsapp: '',
    telegram_bot_token: '',
    telegram_chat_id: '',
    discord_webhook_url: ''
  });
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}/api/settings`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setSettings(prev => ({ ...prev, ...data }));
        }
      } catch (err) {
        console.error('Failed to load settings', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/settings`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ settings })
      });
      if (res.ok) {
        alert('Pengaturan berhasil disimpan!');
      } else {
        alert('Gagal menyimpan pengaturan');
      }
    } catch (err) {
      alert('Terjadi kesalahan saat menyimpan pengaturan');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestAlert = async () => {
    setIsTesting(true);
    try {
      const res = await fetchWithAuth('/api/alerts/test', {
        method: 'POST'
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message);
      } else {
        alert('Gagal: ' + data.error);
      }
    } catch (err) {
      alert('Terjadi kesalahan saat test notifikasi');
    } finally {
      setIsTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500 font-medium">Memuat pengaturan...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 overflow-hidden">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 p-8 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-10 rounded-full -translate-y-1/2 translate-x-1/4 blur-3xl"></div>
          <div className="relative z-10 flex items-center gap-4">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20 shadow-inner">
              <Store size={32} className="text-white" />
            </div>
            <div>
              <h2 className="text-3xl font-black tracking-tight">Pengaturan Toko & Notifikasi</h2>
              <p className="text-emerald-50 font-medium opacity-90 mt-1 text-sm">Kelola konfigurasi kontak dan integrasi notifikasi sistem POS Anda.</p>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSave} className="p-8 space-y-8">
          
          <div className="space-y-6">
            <h3 className="text-lg font-bold text-gray-900 border-b border-gray-100 pb-2 flex items-center gap-2">
              <Phone size={18} className="text-emerald-500"/> Kontak & Informasi Dasar
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block mb-2 text-sm font-bold text-gray-700">Email Pemilik / Toko</label>
                <div className="relative">
                  <span className="absolute left-4 top-3 text-gray-400"><Mail size={18}/></span>
                  <input 
                    type="email" 
                    value={settings.owner_email || ''} 
                    onChange={e => setSettings({...settings, owner_email: e.target.value})} 
                    className="bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-3 pl-12 transition-all" 
                    placeholder="nama@toko.com" 
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2 ml-1">Digunakan untuk mengirim laporan penjualan mingguan (segera hadir).</p>
              </div>

              <div>
                <label className="block mb-2 text-sm font-bold text-gray-700">Nomor WhatsApp Admin</label>
                <div className="relative">
                  <span className="absolute left-4 top-3 text-gray-400"><Phone size={18}/></span>
                  <input 
                    type="text" 
                    value={settings.owner_whatsapp || ''} 
                    onChange={e => setSettings({...settings, owner_whatsapp: e.target.value})} 
                    className="bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-3 pl-12 transition-all" 
                    placeholder="+628123456789" 
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2 ml-1">Digunakan untuk menerima notifikasi khusus via WA API.</p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <h3 className="text-lg font-bold text-gray-900 border-b border-gray-100 pb-2 flex items-center gap-2 mt-8">
              <MessageCircle size={18} className="text-blue-500"/> Integrasi Telegram (Notifikasi Stok)
            </h3>
            
            <div className="bg-blue-50/50 rounded-2xl p-4 border border-blue-100 flex gap-3">
              <Info size={20} className="text-blue-500 shrink-0 mt-0.5" />
              <p className="text-sm text-blue-800 leading-relaxed">
                Untuk menerima notifikasi <b>stok menipis</b> secara real-time, Anda dapat menghubungkan bot Telegram. Dapatkan <i>Bot Token</i> dari BotFather, lalu dapatkan <i>Chat ID</i> Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block mb-2 text-sm font-bold text-gray-700">Telegram Bot Token</label>
                <input 
                  type="text" 
                  value={settings.telegram_bot_token || ''} 
                  onChange={e => setSettings({...settings, telegram_bot_token: e.target.value})} 
                  className="bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 block w-full p-3 transition-all font-mono text-xs" 
                  placeholder="123456789:ABCdefGHIJklmNOPqrstUVWXYZ" 
                />
              </div>

              <div>
                <label className="block mb-2 text-sm font-bold text-gray-700">Telegram Chat ID</label>
                <input 
                  type="text" 
                  value={settings.telegram_chat_id || ''} 
                  onChange={e => setSettings({...settings, telegram_chat_id: e.target.value})} 
                  className="bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 block w-full p-3 transition-all font-mono text-xs" 
                  placeholder="-100123456789" 
                />
              </div>
            </div>
          </div>
          
          <div className="pt-6 mt-10 border-t border-gray-100 flex justify-between items-center">
            <button 
              type="button" 
              onClick={handleTestAlert}
              disabled={isTesting}
              className="flex items-center gap-2 bg-blue-50 text-blue-600 hover:bg-blue-100 px-6 py-3 rounded-2xl font-bold transition-all disabled:opacity-70 disabled:cursor-not-allowed border border-blue-200"
            >
              <BellRing size={18} />
              {isTesting ? 'Mengirim Test...' : 'Test Peringatan Stok'}
            </button>

            <button 
              type="submit" 
              disabled={isSaving}
              className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white px-8 py-3.5 rounded-2xl font-black shadow-lg shadow-emerald-500/30 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <Save size={20} />
              )}
              {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SettingsPage;
