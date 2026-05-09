import { useState, useEffect } from 'react'
import { ChevronLeft, Plus, Search, Pencil, Trash2, User, Phone, Mail, MapPin, X, Info, PhoneCall, MessageSquare, Send, MoreHorizontal, UserPlus } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'

export default function CustomerManagement({ onBack, hideHeader = false }) {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '' })

  useEffect(() => {
    fetchCustomers()
  }, [])

  const fetchCustomers = async () => {
    setLoading(true)
    try {
      const res = await fetchWithAuth('/api/customers')
      if (res.ok) setCustomers(await res.json())
    } catch (e) {
      console.error('Failed to fetch customers', e)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async () => {
    if (!form.name.trim()) return alert('Nama pelanggan wajib diisi')
    try {
      const url = editingCustomer
        ? `/api/customers/${editingCustomer.id_customer}`
        : `/api/customers`
      const method = editingCustomer ? 'PUT' : 'POST'

      const res = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(form)
      })
      if (res.ok) {
        setShowForm(false)
        setEditingCustomer(null)
        setForm({ name: '', phone: '', email: '', address: '', notes: '' })
        fetchCustomers()
      }
    } catch (e) {
      alert('Gagal menyimpan pelanggan')
    }
  }

  const handleEdit = (customer) => {
    setEditingCustomer(customer)
    setForm({
      name: customer.name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      notes: customer.notes || ''
    })
    setShowForm(true)
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus pelanggan ini?')) return
    try {
      await fetchWithAuth(`/api/customers/${id}`, { method: 'DELETE' })
      fetchCustomers()
    } catch (e) {
      alert('Gagal menghapus pelanggan')
    }
  }

  const filtered = customers.filter(c => {
    const q = searchQuery.toLowerCase()
    return c.name.toLowerCase().includes(q) || (c.phone || '').includes(q)
  })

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
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Pelanggan</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Database Management</p>
          </div>
          <button
            onClick={() => { setEditingCustomer(null); setForm({ name: '', phone: '', email: '', address: '', notes: '' }); setShowForm(true) }}
            className="w-10 h-10 flex items-center justify-center bg-[#001D3D] text-white rounded-xl shadow-lg shadow-blue-900/20 active:scale-95 transition-all"
          >
            <UserPlus size={18} />
          </button>
        </header>
      )}

      {/* Search & Stats Section */}
      <div className="px-6 pt-6 pb-4 space-y-4 relative z-10">
        <div className="flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-5 py-4 gap-3 focus-within:border-[#001D3D] focus-within:ring-4 focus-within:ring-[#001D3D]/5 transition-all group">
          <Search size={18} className="text-gray-300 group-focus-within:text-[#001D3D]" />
          <input
            type="text"
            placeholder="Cari database pelanggan.."
            className="flex-1 bg-transparent text-sm font-bold outline-none placeholder-gray-300"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        
        <div className="flex items-center justify-between">
           <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Total Record</span>
              <span className="bg-[#001D3D] text-white text-[10px] font-black px-2 py-0.5 rounded-md leading-none">{filtered.length}</span>
           </div>
           {hideHeader && (
             <button
               onClick={() => { setEditingCustomer(null); setForm({ name: '', phone: '', email: '', address: '', notes: '' }); setShowForm(true) }}
               className="flex items-center gap-2 text-[#001D3D] bg-blue-50 px-4 py-2 rounded-xl transition-all active:scale-95 border border-blue-100"
             >
                <Plus size={14} className="stroke-[3px]" />
                <span className="text-[10px] font-black uppercase tracking-widest">Baru</span>
             </button>
           )}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-6 pb-24 relative z-10">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 opacity-50">
             <div className="w-12 h-12 border-4 border-gray-100 border-t-[#001D3D] rounded-full animate-spin mb-6" />
             <p className="text-[10px] font-black uppercase tracking-widest">Indexing Database...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-24 text-center">
            <div className="w-24 h-24 bg-gray-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6">
               <User size={42} className="text-gray-200"/>
            </div>
            <h3 className="font-black text-gray-400 text-sm uppercase tracking-widest">{searchQuery ? 'Tidak Ditemukan' : 'Database Kosong'}</h3>
            <p className="text-[10px] text-gray-300 font-bold mt-1">{searchQuery ? 'Coba kata kunci lain' : 'Mulai tambahkan pelanggan baru'}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {filtered.map(customer => (
              <div key={customer.id_customer} className="bg-white rounded-[2rem] border border-gray-100 p-6 hover:shadow-2xl hover:border-[#001D3D] transition-all group relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 rounded-full blur-xl -translate-y-1/2 translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
                
                <div className="flex items-start justify-between relative z-10">
                  <div className="flex items-center gap-4">
                     <div className="w-14 h-14 bg-[#001D3D] text-white rounded-[1.2rem] flex items-center justify-center shadow-lg shadow-blue-900/20 group-hover:scale-105 transition-transform">
                        <User size={24} />
                     </div>
                     <div>
                        <h4 className="font-black text-lg text-gray-900 tracking-tight leading-none mb-1.5">{customer.name}</h4>
                        <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest leading-none">ID: CST-{customer.id_customer}</span>
                     </div>
                  </div>
                  <div className="flex gap-2">
                     <button onClick={() => handleEdit(customer)} className="w-9 h-9 flex items-center justify-center bg-gray-50 text-gray-400 hover:bg-blue-50 hover:text-[#001D3D] rounded-xl transition-all active:scale-90">
                        <Pencil size={16} />
                     </button>
                     <button onClick={() => handleDelete(customer.id_customer)} className="w-9 h-9 flex items-center justify-center bg-gray-50 text-gray-400 hover:bg-rose-50 hover:text-rose-500 rounded-xl transition-all active:scale-90">
                        <Trash2 size={16} />
                     </button>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 relative z-10">
                   <div className="bg-gray-50/50 p-3 rounded-2xl border border-gray-100 space-y-1">
                      <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest">Informasi Kontak</p>
                      <p className="text-xs font-bold text-gray-700 truncate">{customer.phone || 'No Phone'}</p>
                   </div>
                   <div className="bg-gray-50/50 p-3 rounded-2xl border border-gray-100 space-y-1">
                      <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest">Status Akun</p>
                      <div className="flex items-center gap-1.5">
                         <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                         <span className="text-[10px] font-black text-gray-900 uppercase">Verified</span>
                      </div>
                   </div>
                </div>

                {(customer.address || customer.notes) && (
                  <div className="mt-4 pt-4 border-t border-gray-50 space-y-2 relative z-10">
                    {customer.address && (
                      <div className="flex items-center gap-2 text-gray-400">
                        <MapPin size={12} className="shrink-0" />
                        <span className="text-[10px] font-bold truncate leading-none">{customer.address}</span>
                      </div>
                    )}
                    {customer.notes && (
                      <div className="flex items-center gap-2 text-gray-400">
                        <Info size={12} className="shrink-0" />
                        <span className="text-[10px] font-bold italic truncate leading-none">"{customer.notes}"</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Form Bottom Sheet */}
      {showForm && (
        <div className="fixed inset-0 bg-[#001D3D]/40 backdrop-blur-sm z-[200] flex items-end justify-center" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-t-[3rem] w-full max-w-md p-8 pb-10 space-y-8 animate-in slide-in-from-bottom duration-500 max-h-[90vh] overflow-y-auto no-scrollbar" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <div className="space-y-1">
                <h3 className="font-black text-2xl tracking-tighter text-[#001D3D]">{editingCustomer ? 'Perbarui Profil' : 'Pelanggan Baru'}</h3>
                <p className="text-[9px] font-black text-gray-300 uppercase tracking-[0.2em]">Profile Synchronization</p>
              </div>
              <button onClick={() => setShowForm(false)} className="w-12 h-12 bg-gray-100 flex items-center justify-center rounded-2xl text-gray-400 hover:text-gray-600 transition-all active:scale-90"><X size={24} /></button>
            </div>

            <div className="space-y-5">
              <FormField label="Nama Lengkap *" value={form.name} onChange={v => setForm(f => ({...f, name: v}))} placeholder="Input nama resmi pelanggan.." icon={<User size={16}/>} />
              <FormField label="Nomor Telepon / WA" value={form.phone} onChange={v => setForm(f => ({...f, phone: v}))} placeholder="Contoh: 08123456789" type="tel" icon={<Phone size={16}/>} />
              <FormField label="Alamat Surel (Email)" value={form.email} onChange={v => setForm(f => ({...f, email: v}))} placeholder="email@domain.com" type="email" icon={<Mail size={16}/>} />
              <FormField label="Alamat Domisili" value={form.address} onChange={v => setForm(f => ({...f, address: v}))} placeholder="Alamat lengkap pengiriman.." icon={<MapPin size={16}/>} />
              <FormField label="Catatan Tambahan" value={form.notes} onChange={v => setForm(f => ({...f, notes: v}))} placeholder="Informasi preferensi pelanggan.." icon={<Info size={16}/>} />
            </div>

            <button
              onClick={handleSubmit}
              className="w-full py-6 bg-[#001D3D] text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] shadow-2xl shadow-blue-900/30 active:scale-[0.97] transition-all flex items-center justify-center gap-3"
            >
              <UserPlus size={20} />
              <span>{editingCustomer ? 'PERBARUI DATA' : 'TAMBAH KE DATABASE'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function FormField({ label, value, onChange, placeholder, type = 'text', icon }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-black text-gray-300 uppercase tracking-widest flex items-center gap-2 ml-1">
         {icon} {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-gray-50/50 border border-gray-100 rounded-[1.5rem] px-5 py-4 text-sm font-bold outline-none focus:border-[#001D3D] focus:ring-4 focus:ring-[#001D3D]/5 transition-all placeholder:text-gray-300"
      />
    </div>
  )
}
