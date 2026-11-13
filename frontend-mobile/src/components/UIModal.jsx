import React from 'react'
import { createPortal } from 'react-dom'
import { ShieldAlert, AlertCircle, CheckCircle2, AlertTriangle, LogIn, X } from 'lucide-react'

export default function UIModal({
  isOpen,
  type = 'info', // 'session_expired' | 'error' | 'success' | 'confirm' | 'info'
  title,
  message,
  confirmText,
  cancelText = 'Batal',
  onConfirm,
  onCancel,
  onClose,
  preventDismiss = false
}) {
  if (!isOpen) return null

  const isSessionExpired = type === 'session_expired'
  const isConfirm = type === 'confirm'
  const isError = type === 'error'
  const isSuccess = type === 'success'

  const handleConfirm = (e) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    if (onConfirm) onConfirm()
    else if (onClose) onClose()
  }

  const handleCancel = (e) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    if (onCancel) onCancel()
    else if (onClose) onClose()
  }

  const handleClose = (e) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    if (onClose) onClose()
    else if (onCancel) onCancel()
    else if (onConfirm) onConfirm()
  }

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !preventDismiss && !isSessionExpired) {
      handleClose(e)
    }
  }

  return createPortal(
    <div 
      className="fixed inset-0 bg-black/60 z-[999] flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200"
      onClick={handleBackdropClick}
    >
      <div 
        className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-gray-100 p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-200 relative"
      >
        {!preventDismiss && !isSessionExpired && (
          <button
            type="button"
            onClick={handleClose}
            className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 rounded-full text-gray-400 transition-colors"
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        )}

        {/* Icon Header */}
        {isSessionExpired && (
          <div className="relative mb-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shadow-inner">
              <ShieldAlert size={32} strokeWidth={2.2} />
            </div>
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-amber-500"></span>
            </span>
          </div>
        )}

        {isError && (
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 mb-4 shadow-inner">
            <AlertCircle size={32} strokeWidth={2.2} />
          </div>
        )}

        {isSuccess && (
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 mb-4 shadow-inner">
            <CheckCircle2 size={32} strokeWidth={2.2} />
          </div>
        )}

        {isConfirm && (
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 mb-4 shadow-inner">
            <AlertTriangle size={32} strokeWidth={2.2} />
          </div>
        )}

        {type === 'info' && (
          <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-[#001D3D] mb-4 shadow-inner">
            <AlertCircle size={32} strokeWidth={2.2} />
          </div>
        )}

        {/* Title */}
        <h3 className="font-black text-lg text-gray-900 leading-snug mb-1.5">
          {title || (isSessionExpired ? 'Sesi Login Telah Berakhir' : isError ? 'Terjadi Kesalahan' : isSuccess ? 'Berhasil' : 'Konfirmasi')}
        </h3>

        {/* Message */}
        <p className="text-xs font-medium text-gray-500 leading-relaxed max-w-[280px] mb-6">
          {message}
        </p>

        {/* Actions */}
        <div className="w-full flex gap-2">
          {isConfirm && onCancel && (
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-700 rounded-xl font-bold text-xs transition-all cursor-pointer select-none"
            >
              {cancelText}
            </button>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            className={`flex-1 py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer select-none ${
              isError
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20'
                : isSuccess
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                : 'bg-[#001D3D] hover:bg-[#002d5e] text-white shadow-blue-900/20'
            }`}
          >
            {isSessionExpired && <LogIn size={15} strokeWidth={2.5} />}
            <span>{confirmText || (isSessionExpired ? 'Masuk Kembali' : isConfirm ? 'Ya, Lanjutkan' : 'Mengerti')}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
