import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Printer, Receipt, Save, X, Bluetooth, Smartphone } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'

export default function StoreManagement({ onBack, hideHeader = false }) {
  const [loading, setLoading] = useState(true)
  const [storeConfig, setStoreConfig] = useState({
    store_name: 'Soto Bening Ambarawa',
    store_address: 'Jl. Jenderal Sudirman No. 123',
    store_phone: '0812-3456-7890',
    receipt_header: 'Selamat Datang!',
    receipt_footer: 'Terima Kasih Atas Kunjungan Anda',
    printer_name: '',
    printer_type: 'thermal_80mm'
  })

  const [activeModal, setActiveModal] = useState(null) // 'info' | 'receipt' | 'printer'
  const [tempConfig, setTempConfig] = useState({})

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const res = await fetchWithAuth('/api/settings')
      if (res.ok) {
        const data = await res.json()
        setStoreConfig(prev => ({ ...prev, ...data }))
      }
    } catch (e) {
      console.error('Failed to fetch settings', e)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (updates) => {
    try {
      const res = await fetchWithAuth('/api/settings', {
        method: 'POST',
        body: JSON.stringify({ settings: updates })
      })
      if (res.ok) {
        setStoreConfig(prev => ({ ...prev, ...updates }))
        setActiveModal(null)
      } else {
        const err = await res.json().catch(() => ({}))
        alert(err.error === 'Require Admin Role'
          ? 'Hanya akun Admin yang dapat menyimpan perubahan pengaturan toko.'
          : (err.error || 'Gagal menyimpan pengaturan'))
      }
    } catch (e) {
      alert('Gagal menyimpan pengaturan')
    }
  }

  const openModal = (type) => {
    setTempConfig({ ...storeConfig })
    setActiveModal(type)
  }

  if (loading) {
    return <div className="flex items-center justify-center h-full text-gray-400 text-xs font-bold uppercase tracking-widest">Memuat Pengaturan...</div>
  }

  return (
    <div className="flex flex-col h-full w-full bg-gray-50 text-gray-900 font-sans">
      {/* Header */}
      {!hideHeader && (
        <header className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-200/60 shrink-0">
          <button onClick={onBack} className="p-1.5 hover:bg-gray-100 rounded-full transition-colors -ml-1.5">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-base tracking-tight">Kelola Toko</h1>
        </header>
      )}

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Printer & Struk */}
        <SectionTitle title="Printer & Struk" />
        <div className="bg-white divide-y divide-gray-100 shadow-sm border-y border-gray-100">
          <SettingRow
            label="Pengaturan Printer"
            subtitle={storeConfig.printer_name || 'Belum terhubung'}
            icon={<Bluetooth size={18} className="text-blue-500" />}
            onClick={() => openModal('printer')}
          />
          <SettingRow
            label="Konfigurasi Struk"
            subtitle="Edit header & footer struk"
            icon={<Receipt size={18} className="text-orange-500" />}
            onClick={() => openModal('receipt')}
          />
        </div>

        {/* Info Toko */}
        <SectionTitle title="Informasi Toko" />
        <div className="bg-white divide-y divide-gray-100 shadow-sm border-y border-gray-100">
          <SettingRow
            label="Identitas Toko"
            subtitle={`${storeConfig.store_name}\n${storeConfig.store_address}`}
            icon={<Smartphone size={18} className="text-indigo-500" />}
            onClick={() => openModal('info')}
          />
        </div>

        <div className="p-8 text-center">
          <p className="text-[10px] text-gray-300 font-bold uppercase tracking-[0.2em]">Soto Bening Ambarawa v1.2</p>
        </div>
      </div>

      {/* Modal Edit Info Toko */}
      {activeModal === 'info' && (
        <Modal 
          title="Identitas Toko" 
          onClose={() => setActiveModal(null)}
          onSave={() => handleSave({
            store_name: tempConfig.store_name,
            store_address: tempConfig.store_address,
            store_phone: tempConfig.store_phone
          })}
        >
          <div className="space-y-4">
            <FormField label="Nama Toko" value={tempConfig.store_name} onChange={v => setTempConfig({...tempConfig, store_name: v})} />
            <FormField label="Alamat Toko" value={tempConfig.store_address} onChange={v => setTempConfig({...tempConfig, store_address: v})} isArea />
            <FormField label="No. Telepon" value={tempConfig.store_phone} onChange={v => setTempConfig({...tempConfig, store_phone: v})} />
          </div>
        </Modal>
      )}

      {/* Modal Edit Struk */}
      {activeModal === 'receipt' && (
        <Modal 
          title="Konfigurasi Struk" 
          onClose={() => setActiveModal(null)}
          onSave={() => handleSave({
            receipt_header: tempConfig.receipt_header,
            receipt_footer: tempConfig.receipt_footer
          })}
        >
          <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-xl border border-dashed border-gray-200 mb-4">
              <p className="text-[10px] font-black text-gray-400 uppercase mb-2 text-center">Preview Struk</p>
              <div className="bg-white p-4 shadow-sm text-center font-mono text-[10px] space-y-1">
                <p className="font-bold uppercase">{tempConfig.store_name}</p>
                <p className="italic">{tempConfig.receipt_header}</p>
                <div className="border-t border-gray-200 my-2" />
                <p>... detail pesanan ...</p>
                <div className="border-t border-gray-200 my-2" />
                <p className="italic">{tempConfig.receipt_footer}</p>
              </div>
            </div>
            <FormField label="Pesan Header" value={tempConfig.receipt_header} onChange={v => setTempConfig({...tempConfig, receipt_header: v})} />
            <FormField label="Pesan Footer" value={tempConfig.receipt_footer} onChange={v => setTempConfig({...tempConfig, receipt_footer: v})} />
          </div>
        </Modal>
      )}

      {/* Modal Printer */}
      {activeModal === 'printer' && (
        <Modal 
          title="Pengaturan Printer" 
          onClose={() => setActiveModal(null)}
          onSave={() => handleSave({
            printer_name: tempConfig.printer_name,
            printer_type: tempConfig.printer_type
          })}
        >
          <div className="space-y-4">
            <div className="bg-blue-50 p-4 rounded-2xl flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center text-white">
                <Bluetooth size={20} />
              </div>
              <div className="flex-1">
                <p className="text-xs font-black text-blue-900">Bluetooth Printer</p>
                <p className="text-[10px] text-blue-700">Hubungkan printer thermal via bluetooth</p>
              </div>
            </div>
            <FormField label="Nama Perangkat / ID" value={tempConfig.printer_name} onChange={v => setTempConfig({...tempConfig, printer_name: v})} placeholder="Contoh: RPP02N" />
            <div>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Ukuran Kertas</label>
              <div className="grid grid-cols-2 gap-2">
                {['58mm', '80mm'].map(size => (
                  <button 
                    key={size}
                    onClick={() => setTempConfig({...tempConfig, printer_type: size})}
                    className={`py-3 rounded-xl text-xs font-bold border transition-all ${
                      tempConfig.printer_type === size ? 'bg-[#001D3D] border-[#001D3D] text-white' : 'bg-white border-gray-100 text-gray-500'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

function SectionTitle({ title }) {
  return (
    <div className="px-5 pt-8 pb-2">
      <h3 className="font-black text-[11px] text-gray-400 uppercase tracking-widest">{title}</h3>
    </div>
  )
}

function SettingRow({ label, subtitle, icon, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between px-5 py-5 text-left hover:bg-gray-50 transition-colors active:bg-gray-100"
    >
      <div className="flex items-center gap-4">
        {icon && <div className="shrink-0">{icon}</div>}
        <div>
          <span className="font-bold text-[14px] text-gray-800 block leading-tight">{label}</span>
          {subtitle && <span className="text-xs text-gray-400 mt-1 block whitespace-pre-line leading-relaxed">{subtitle}</span>}
        </div>
      </div>
      <ChevronRight size={18} className="text-gray-300 shrink-0" />
    </button>
  )
}

function Modal({ title, children, onClose, onSave }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-[300] flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-t-[2.5rem] sm:rounded-[2rem] w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-in slide-in-from-bottom duration-300 sm:zoom-in-95">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between shrink-0">
          <h3 className="font-black text-lg text-gray-900 tracking-tight">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400">
            <X size={24} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto no-scrollbar p-6">
          {children}
        </div>
        <div className="p-6 bg-gray-50 border-t border-gray-100 shrink-0">
          <button 
            onClick={onSave}
            className="w-full py-4 bg-[#001D3D] text-white rounded-2xl font-black text-sm tracking-wider active:scale-[0.98] transition-all shadow-xl shadow-blue-900/20"
          >
            SIMPAN PERUBAHAN
          </button>
        </div>
      </div>
    </div>
  )
}

function FormField({ label, value, onChange, placeholder, isArea = false }) {
  return (
    <div>
      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1.5">{label}</label>
      {isArea ? (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:border-[#001D3D] focus:ring-4 focus:ring-blue-50 transition-all resize-none"
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:border-[#001D3D] focus:ring-4 focus:ring-blue-50 transition-all"
        />
      )}
    </div>
  )
}
