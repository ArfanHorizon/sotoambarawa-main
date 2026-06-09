import React, { useState, useEffect } from 'react';
import { Download, X, Share } from 'lucide-react';

const InstallPWA = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    // Deteksi apakah aplikasi sudah dijalankan dari Home Screen (Standalone Mode)
    const isAppStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    setIsStandalone(isAppStandalone);

    if (isAppStandalone) {
      return; // Sembunyikan notifikasi jika sudah terpasang
    }

    // Deteksi perangkat iOS (Apple)
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isApple = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isApple);

    if (isApple) {
      // Munculkan instruksi manual untuk iOS setelah 2 detik
      setTimeout(() => setShowPrompt(true), 2000);
    }

    // Tangkap event bawaan Chrome/Android untuk memunculkan tombol Install
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault(); // Cegah prompt bawaan browser yang jelek
      setDeferredPrompt(e); // Simpan event-nya
      setShowPrompt(true); // Tampilkan UI kita
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    
    // Munculkan dialog install asli dari browser
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setShowPrompt(false); // Sembunyikan jika user menerima
    }
    setDeferredPrompt(null);
  };

  if (isStandalone || !showPrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 bg-white rounded-2xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] border border-green-100 p-4 z-[9999] flex flex-col gap-3 transition-transform duration-500 translate-y-0">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center shrink-0">
            <Download size={20} className="text-green-600" />
          </div>
          <div>
            <h3 className="font-bold text-gray-800 text-sm">Install Soto Bening POS</h3>
            <p className="text-xs text-gray-500 mt-0.5">Akses lebih cepat langsung dari Home Screen</p>
          </div>
        </div>
        <button onClick={() => setShowPrompt(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100">
          <X size={18} />
        </button>
      </div>

      {isIOS ? (
        <div className="bg-gray-50 p-3 rounded-xl text-xs text-gray-600 flex flex-col gap-2">
          <span className="flex items-center gap-2">
            <Share size={16} className="shrink-0 text-blue-500" />
            Tekan ikon <b>Share</b> di bawah layar browser Anda
          </span>
          <span className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-gray-200 shrink-0 flex items-center justify-center text-[10px] font-bold">+</div>
            Lalu pilih <b>"Add to Home Screen"</b>
          </span>
        </div>
      ) : (
        <button 
          onClick={handleInstallClick}
          className="w-full bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.98] text-white text-sm font-bold py-2.5 rounded-xl transition-all"
        >
          Install Sekarang
        </button>
      )}
    </div>
  );
};

export default InstallPWA;
