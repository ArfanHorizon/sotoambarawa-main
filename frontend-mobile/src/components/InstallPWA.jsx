import React, { useState, useEffect } from 'react';
import { Download, X, Share } from 'lucide-react';

const InstallPWA = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const isAppStandalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    setIsStandalone(isAppStandalone);

    if (isAppStandalone || sessionStorage.getItem('pwa_prompt_dismissed') === '1') {
      return;
    }

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isApple = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isApple);

    if (isApple) {
      const timer = setTimeout(() => setShowPrompt(true), 2000);
      return () => clearTimeout(timer);
    }

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleDismiss = () => {
    setShowPrompt(false);
    try {
      sessionStorage.setItem('pwa_prompt_dismissed', '1');
    } catch {}
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowPrompt(false);
    }
    setDeferredPrompt(null);
  };

  if (isStandalone || !showPrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 max-w-md mx-auto bg-white rounded-2xl shadow-[0_12px_36px_-8px_rgba(0,29,61,0.22)] border border-gray-200/80 p-4 z-[9999] flex flex-col gap-3.5 animate-in slide-in-from-bottom-4 duration-300">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 bg-[#001D3D] rounded-xl p-1.5 flex items-center justify-center shrink-0 shadow-sm border border-[#001D3D]/10">
            <img
              src="/logo.png"
              alt="Logo Soto Bening Ambarawa"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-gray-900 text-sm leading-tight truncate">
              Soto Bening Ambarawa POS
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 leading-snug">
              Pasang di layar utama untuk akses kasir lebih cepat &amp; mode layar penuh
            </p>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-colors shrink-0"
          aria-label="Tutup"
        >
          <X size={16} />
        </button>
      </div>

      {isIOS ? (
        <div className="bg-gray-50 border border-gray-100 p-3 rounded-xl text-xs text-gray-600 flex flex-col gap-2">
          <span className="flex items-center gap-2">
            <Share size={15} className="shrink-0 text-[#001D3D]" />
            Tekan ikon <b>Share</b> di bagian bawah browser Safari
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded bg-gray-200 text-gray-800 shrink-0 flex items-center justify-center text-[11px] font-bold">+</span>
            Lalu pilih <b>&quot;Add to Home Screen&quot;</b>
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            onClick={handleDismiss}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
          >
            Nanti
          </button>
          <button
            onClick={handleInstallClick}
            className="flex-1 bg-[#001D3D] hover:bg-black active:scale-[0.98] text-white text-xs font-bold py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <Download size={15} className="text-[#FFC300]" />
            <span>Install Aplikasi</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default InstallPWA;
