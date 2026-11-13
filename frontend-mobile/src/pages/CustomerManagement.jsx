import { useState, useEffect } from 'react'
import { ChevronLeft, Plus, Search, Pencil, Trash2, User, Phone, Mail, MapPin, X } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'
import UIModal from '../components/UIModal'

export default function CustomerManagement({ onBack, hideHeader = false }) {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '' })
  const [modalConfig, setModalConfig] = useState(null)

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
    if (!form.name.trim()) {
      setModalConfig({
        type: 'warning',
        title: 'Perhatian',
        message: 'Nama pelanggan wajib diisi sebelum menyimpan.',
        confirmText: 'Mengerti',
        onConfirm: () => setModalConfig(null)
      })
      return
    }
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
      } else {
        setModalConfig({
          type: 'danger',
          title: 'Gagal Menyimpan',
          message: 'Terjadi kesalahan saat menyimpan data pelanggan.',
          confirmText: 'Tutup',
          onConfirm: () => setModalConfig(null)
        })
      }
    } catch (e) {
      setModalConfig({
        type: 'danger',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server.',
        confirmText: 'Tutup',
        onConfirm: () => setModalConfig(null)
      })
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

  const handleDelete = (id, customerName) => {
    setModalConfig({
      type: 'confirm',
      title: 'Hapus Pelanggan',
      message: `Apakah Anda yakin ingin menghapus data pelanggan "${customerName}"?`,
      confirmText: 'Hapus',
      cancelText: 'Batal',
      onConfirm: async () => {
        setModalConfig(null)
        try {
          const res = await fetchWithAuth(`/api/customers/${id}`, { method: 'DELETE' })
          if (res.ok) {
            fetchCustomers()
          } else {
            setModalConfig({
              type: 'danger',
              title: 'Gagal Hapus',
              message: 'Tidak dapat menghapus pelanggan dari sistem.',
              confirmText: 'Tutup',
              onConfirm: () => setModalConfig(null)
            })
          }
        } catch (e) {
          setModalConfig({
            type: 'danger',
            title: 'Kesalahan Jaringan',
            message: 'Gagal menghubungi server.',
            confirmText: 'Tutup',
            onConfirm: () => setModalConfig(null)
          })
        }
      },
      onCancel: () => setModalConfig(null)
    })
  }

  const filtered = customers.filter(c => {
    const q = searchQuery.toLowerCase()
    return c.name.toLowerCase().includes(q) || (c.phone || '').includes(q)
  })

  return (
    <div className="flex flex-col h-full w-full bg-gray-50 text-gray-900 font-sans">
      {/* Header */}
      {!hideHeader && (
        <header className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-200/60 shrink-0">
          <button onClick={onBack} className="p-1.5 hover:bg-gray-100 rounded-full transition-colors -ml-1.5">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-base tracking-tight flex-1">Pelanggan</h1>
          <button
            onClick={() => { setEditingCustomer(null); setForm({ name: '', phone: '', email: '', address: '', notes: '' }); setShowForm(true) }}
            className="bg-[#001D3D] text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Plus size={14} /> Tambah
          </button>
        </header>
      )}

      {/* Sticky Add Button when header is hidden */}
      {hideHeader && (
        <div className="px-4 py-3 bg-white border-b border-gray-100 flex justify-between items-center shrink-0">
           <h2 className="font-bold text-sm text-gray-800">Daftar Pelanggan</h2>
           <button
             onClick={() => { setEditingCustomer(null); setForm({ name: '', phone: '', email: '', address: '', notes: '' }); setShowForm(true) }}
             className="bg-[#001D3D] text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 active:scale-95 transition-all"
           >
             <Plus size={14} /> Tambah
           </button>
        </div>
      )}

      {/* Search */}
      <div className="px-4 pt-3 pb-2 bg-white">
        <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 gap-2">
          <input
            type="text"
            placeholder="Cari pelanggan.."
            className="flex-1 bg-transparent text-sm outline-none placeholder-gray-400"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          <Search size={18} className="text-gray-400" />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-6">
        {loading ? (
          <div className="text-center py-12 text-gray-400 text-sm">Memuat pelanggan...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12">
            <User size={48} className="text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">{searchQuery ? 'Tidak ditemukan' : 'Belum ada pelanggan'}</p>
          </div>
        ) : (
          <div className="space-y-2.5 mt-3">
            {filtered.map(customer => (
              <div key={customer.id_customer} className="bg-white rounded-xl border border-gray-100 p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                    <User size={18} className="text-blue-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm">{customer.name}</p>
                    {customer.phone && (
                      <div className="flex items-center gap-1.5 mt-1 text-gray-400">
                        <Phone size={12} />
                        <span className="text-xs">{customer.phone}</span>
                      </div>
                    )}
                    {customer.email && (
                      <div className="flex items-center gap-1.5 mt-0.5 text-gray-400">
                        <Mail size={12} />
                        <span className="text-xs">{customer.email}</span>
                      </div>
                    )}
                    {customer.address && (
                      <div className="flex items-center gap-1.5 mt-0.5 text-gray-400">
                        <MapPin size={12} />
                        <span className="text-xs truncate">{customer.address}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button onClick={() => handleEdit(customer)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => handleDelete(customer.id_customer, customer.name)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                {customer.notes && (
                  <p className="text-[11px] text-gray-400 mt-2 ml-[52px] italic">"{customer.notes}"</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Form Bottom Sheet */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-sm animate-in fade-in" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md p-6 space-y-4 max-h-[85vh] overflow-y-auto shadow-2xl animate-in slide-in-from-bottom sm:zoom-in-95" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="font-black text-base">{editingCustomer ? 'Edit Pelanggan' : 'Tambah Pelanggan'}</h3>
              <button onClick={() => setShowForm(false)} className="p-1 text-gray-400 hover:text-gray-600"><X size={22} /></button>
            </div>

            <div className="space-y-3">
              <FormField label="Nama *" value={form.name} onChange={v => setForm(f => ({...f, name: v}))} placeholder="Nama pelanggan" />
              <FormField label="No. HP" value={form.phone} onChange={v => setForm(f => ({...f, phone: v}))} placeholder="08xxxx" type="tel" />
              <FormField label="Email" value={form.email} onChange={v => setForm(f => ({...f, email: v}))} placeholder="email@contoh.com" type="email" />
              <FormField label="Alamat" value={form.address} onChange={v => setForm(f => ({...f, address: v}))} placeholder="Alamat lengkap" />
              <FormField label="Catatan" value={form.notes} onChange={v => setForm(f => ({...f, notes: v}))} placeholder="Catatan tambahan" />
            </div>

            <button
              onClick={handleSubmit}
              className="w-full py-4 bg-[#001D3D] text-white rounded-2xl font-black text-sm tracking-wider active:scale-[0.98] transition-all"
            >
              SIMPAN
            </button>
          </div>
        </div>
      )}

      {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
    </div>
  )
}

function FormField({ label, value, onChange, placeholder, type = 'text' }) {
  return (
    <div>
      <label className="text-xs font-bold text-gray-500 block mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#001D3D] focus:ring-1 focus:ring-[#001D3D]/20 transition-all"
      />
    </div>
  )
}
