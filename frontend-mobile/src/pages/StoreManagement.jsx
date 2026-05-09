import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Printer, Receipt, Save, X, Bluetooth, Smartphone, Store, MapPin, Phone, Info, LayoutTemplate, Settings2, Sparkles, CheckCircle2 } from 'lucide-react'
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
    return (
      <div className="flex flex-col items-center justify-center h-full bg-white opacity-50">
         <div className="w-12 h-12 border-4 border-gray-100 border-t-[#001D3D] rounded-full animate-spin mb-6" />
         <p className="text-[10px] font-black uppercase tracking-widest text-[#001D3D]">Syncing Store Config...</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
      {/* Background Decoration */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

      {/* Header */}
      {!hideHeader && (
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={onBack} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Kelola Toko</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Global Configurations</p>
          </div>
          <div className="w-10 h-10 flex items-center justify-center bg-blue-50 text-[#001D3D] rounded-xl">
             <Settings2 size={18} />
          </div>
        </header>
      )}

      <div className="flex-1 overflow-y-auto no-scrollbar relative z-10 pb-20">
        <div className="px-6 py-8">
           <div className="bg-[#001D3D] rounded-[2.5rem] p-8 text-white shadow-xl shadow-blue-900/20 relative overflow-hidden mb-10">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2" />
              <div className="flex items-center gap-4 mb-6">
                 <div className="w-14 h-14 bg-white/10 backdrop-blur-xl rounded-2xl flex items-center justify-center border border-white/10">
                    <Store size={28} />
                 </div>
                 <div>
                    <h2 className="text-2xl font-black tracking-tighter leading-none mb-1.5">{storeConfig.store_name}</h2>
                    <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest flex items-center gap-2">
                       <CheckCircle2 size={10} className="text-emerald-400" /> Active Branch
                    </p>
                 </div>
              </div>
              <div className="space-y-3">
                 <div className="flex items-center gap-3 text-white/50">
                    <MapPin size={14} className="shrink-0" />
                    <span className="text-[11px] font-bold truncate leading-none">{storeConfig.store_address}</span>
                 </div>
                 <div className="flex items-center gap-3 text-white/50">
                    <Phone size={14} className="shrink-0" />
                    <span className="text-[11px] font-bold leading-none">{storeConfig.store_phone}</span>
                 </div>
              </div>
           </div>

           {/* Printer & Struk Section */}
           <SectionTitle title="Konfigurasi Hardware" icon={<Smartphone size={12}/>} />
           <div className="grid grid-cols-1 gap-4 mt-4 mb-10">
              <SettingCard
                label="Pengaturan Printer"
                subtitle={storeConfig.printer_name || 'Hardware Not Found'}
                icon={<Bluetooth size={24} />}
                color="blue"
                onClick={() => openModal('printer')}
              />
              <SettingCard
                label="Template Struk"
                subtitle="Custom Header & Footer Message"
                icon={<LayoutTemplate size={24} />}
                color="orange"
                onClick={() => openModal('receipt')}
              />
           </div>

           {/* Info Toko Section */}
           <SectionTitle title="Identitas Bisnis" icon={<Store size={12}/>} />
           <div className="grid grid-cols-1 gap-4 mt-4">
              <SettingCard
                label="Edit Informasi Toko"
                subtitle="Nama, Alamat & Kontak Resmi"
                icon={<Smartphone size={24} />}
                color="indigo"
                onClick={() => openModal('info')}
              />
           </div>

           <div className="mt-12 py-8 text-center border-t border-gray-50">
              <p className="text-[10px] text-gray-300 font-black uppercase tracking-[0.4em] flex items-center justify-center gap-2">
                 <Sparkles size={10} />
                 Soto Ambarawa Digital Hub v1.2
              </p>
           </div>
        </div>
      </div>

      {/* Modals - Reusing the high-fidelity Form Bottom Sheet style */}
      {activeModal && (
        <div className="fixed inset-0 bg-[#001D3D]/40 backdrop-blur-sm z-[300] flex items-end justify-center" onClick={() => setActiveModal(null)}>
          <div className="bg-white rounded-t-[3rem] w-full max-w-md p-8 pb-10 space-y-8 animate-in slide-in-from-bottom duration-500 max-h-[90vh] overflow-y-auto no-scrollbar" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <div className="space-y-1">
                <h3 className="font-black text-2xl tracking-tighter text-[#001D3D]">
                   {activeModal === 'info' && 'Identitas Toko'}
                   {activeModal === 'receipt' && 'Template Struk'}
                   {activeModal === 'printer' && 'Hardware Setup'}
                </h3>
                <p className="text-[9px] font-black text-gray-300 uppercase tracking-[0.2em]">System Configuration</p>
              </div>
              <button onClick={() => setActiveModal(null)} className="w-12 h-12 bg-gray-100 flex items-center justify-center rounded-2xl text-gray-400 hover:text-gray-600 transition-all active:scale-90"><X size={24} /></button>
            </div>

            <div className="space-y-6">
              {activeModal === 'info' && (
                <div className="space-y-5">
                  <FormField label="Nama Resmi Toko" value={tempConfig.store_name} onChange={v => setTempConfig({...tempConfig, store_name: v})} icon={<Store size={14}/>} />
                  <FormField label="Alamat Operasional" value={tempConfig.store_address} onChange={v => setTempConfig({...tempConfig, store_address: v})} isArea icon={<MapPin size={14}/>} />
                  <FormField label="Kontak Bisnis" value={tempConfig.store_phone} onChange={v => setTempConfig({...tempConfig, store_phone: v})} icon={<Phone size={14}/>} />
                </div>
              )}

              {activeModal === 'receipt' && (
                <div className="space-y-6">
                  <div className="bg-gray-50 p-6 rounded-[2rem] border border-dashed border-gray-200 relative overflow-hidden group">
                     <div className="absolute top-0 right-0 w-24 h-24 bg-white/50 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2" />
                     <p className="text-[10px] font-black text-gray-300 uppercase mb-4 text-center tracking-widest">LIVE PREVIEW</p>
                     <div className="bg-white p-6 shadow-2xl rounded-xl text-center font-mono text-[10px] space-y-2 border border-gray-100">
                        <p className="font-black text-xs uppercase tracking-tight text-gray-900">{tempConfig.store_name}</p>
                        <p className="text-gray-400 font-bold">{tempConfig.receipt_header}</p>
                        <div className="border-t border-gray-100 my-4" />
                        <div className="flex justify-between text-gray-300 font-black px-2">
                           <span>1x SOTO BENING</span>
                           <span>15,000</span>
                        </div>
                        <div className="border-t border-gray-100 my-4" />
                        <p className="text-gray-400 italic font-bold">"{tempConfig.receipt_footer}"</p>
                     </div>
                  </div>
                  <FormField label="Header Message" value={tempConfig.receipt_header} onChange={v => setTempConfig({...tempConfig, receipt_header: v})} icon={<LayoutTemplate size={14}/>} />
                  <FormField label="Footer Message" value={tempConfig.receipt_footer} onChange={v => setTempConfig({...tempConfig, receipt_footer: v})} icon={<Info size={14}/>} />
                </div>
              )}

              {activeModal === 'printer' && (
                <div className="space-y-6">
                  <div className="bg-blue-50 p-6 rounded-[2rem] flex items-center gap-5 border border-blue-100 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-20 h-20 bg-blue-100/50 rounded-full blur-xl translate-x-1/2 -translate-y-1/2" />
                    <div className="w-14 h-14 bg-blue-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20 relative z-10">
                      <Bluetooth size={28} />
                    </div>
                    <div className="flex-1 relative z-10">
                      <p className="text-xs font-black text-blue-900 uppercase tracking-widest leading-none mb-1">Wireless Link</p>
                      <p className="text-[10px] text-blue-700 font-bold">Thermal printing protocol active.</p>
                    </div>
                  </div>
                  <FormField label="Hardware ID / Alias" value={tempConfig.printer_name} onChange={v => setTempConfig({...tempConfig, printer_name: v})} placeholder="Contoh: RPP02N-BLE" icon={<Printer size={14}/>} />
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-gray-300 uppercase tracking-widest flex items-center gap-2 ml-1">
                       <LayoutTemplate size={14}/> Paper Standards
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {['58mm', '80mm'].map(size => (
                        <button 
                          key={size}
                          onClick={() => setTempConfig({...tempConfig, printer_type: size})}
                          className={`py-4 rounded-2xl text-xs font-black uppercase tracking-widest border transition-all active:scale-95 ${
                            tempConfig.printer_type === size ? 'bg-[#001D3D] border-[#001D3D] text-white shadow-xl shadow-blue-900/10' : 'bg-gray-50 border-gray-100 text-gray-400'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => handleSave(tempConfig)}
              className="w-full py-6 bg-[#001D3D] text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] shadow-2xl shadow-blue-900/30 active:scale-[0.97] transition-all flex items-center justify-center gap-3"
            >
              <Save size={20} />
              <span>SIMPAN KONFIGURASI</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function SectionTitle({ title, icon }) {
  return (
    <div className="flex items-center gap-2 ml-1">
      <span className="text-blue-200">{icon}</span>
      <h3 className="font-black text-[10px] text-gray-300 uppercase tracking-[0.3em]">{title}</h3>
    </div>
  )
}

function SettingCard({ label, subtitle, icon, color, onClick }) {
  const colors = {
     blue: 'bg-blue-50 text-blue-500 border-blue-100',
     orange: 'bg-orange-50 text-orange-500 border-orange-100',
     indigo: 'bg-indigo-50 text-indigo-500 border-indigo-100'
  }
  
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between p-6 bg-white rounded-[2rem] border border-gray-100 hover:shadow-2xl hover:border-[#001D3D] transition-all active:scale-[0.98] group relative overflow-hidden"
    >
      <div className="absolute top-0 right-0 w-24 h-24 bg-gray-50 rounded-full blur-xl translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
      
      <div className="flex items-center gap-5 relative z-10">
        <div className={`w-14 h-14 ${colors[color]} rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-500`}>
           {icon}
        </div>
        <div className="text-left">
          <span className="font-black text-base text-gray-900 tracking-tight block mb-1">{label}</span>
          <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest block leading-none">{subtitle}</span>
        </div>
      </div>
      <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-200 group-hover:bg-[#001D3D] group-hover:text-white transition-all">
         <ChevronRight size={18} strokeWidth={3} />
      </div>
    </button>
  )
}

function FormField({ label, value, onChange, placeholder, isArea = false, icon }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-black text-gray-300 uppercase tracking-widest flex items-center gap-2 ml-1">
         {icon} {label}
      </label>
      {isArea ? (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="w-full bg-gray-50/50 border border-gray-100 rounded-[1.5rem] px-5 py-4 text-sm font-bold outline-none focus:border-[#001D3D] focus:ring-4 focus:ring-[#001D3D]/5 transition-all resize-none placeholder:text-gray-300"
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-gray-50/50 border border-gray-100 rounded-[1.5rem] px-5 py-4 text-sm font-bold outline-none focus:border-[#001D3D] focus:ring-4 focus:ring-[#001D3D]/5 transition-all placeholder:text-gray-300"
        />
      )}
    </div>
  )
}
