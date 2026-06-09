import React, { useState, useEffect, useMemo } from 'react';
import { API_URL } from '../constants';
import Button from '../components/Button';
import Modal from '../components/Modal';
import { Search, Plus, Trash2, Edit2, Users, Phone, MapPin, Mail, UserPlus, FileText } from 'lucide-react';

const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<any | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '' });

  const fetchCustomers = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/customers`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setCustomers(await res.json());
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCustomers(); }, []);

  const filteredCustomers = useMemo(() => {
    return customers.filter(c => 
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      (c.phone && c.phone.includes(searchQuery))
    );
  }, [customers, searchQuery]);

  const handleOpenModal = (customer: any | null = null) => {
    setEditingCustomer(customer);
    if (customer) {
      setForm({
        name: customer.name,
        phone: customer.phone || '',
        email: customer.email || '',
        address: customer.address || '',
        notes: customer.notes || ''
      });
    } else {
      setForm({ name: '', phone: '', email: '', address: '', notes: '' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    const token = localStorage.getItem('token');
    try {
      const url = editingCustomer ? `${API_URL}/api/customers/${editingCustomer.id_customer}` : `${API_URL}/api/customers`;
      const res = await fetch(url, {
        method: editingCustomer ? 'PUT' : 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(form)
      });
      if (res.ok) {
        setIsModalOpen(false);
        fetchCustomers();
      } else {
        alert('Gagal menyimpan pelanggan');
      }
    } catch (err) {
      alert('Gagal menyimpan data');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Hapus pelanggan ini dari database?')) return;
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_URL}/api/customers/${id}`, { 
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchCustomers();
    } catch (err) {
      alert('Gagal menghapus pelanggan');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500 font-medium">Memuat database pelanggan...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/80 backdrop-blur-xl p-4 rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100">
        <div className="relative w-full sm:max-w-md">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search size={18} className="text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Cari nama atau nomor telepon..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-gray-50 border-none text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-emerald-500/20 focus:bg-white block w-full pl-11 p-3 transition-all"
          />
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-blue-500/30 transition-all active:scale-95"
        >
          <UserPlus size={20} />
          Tambah Pelanggan
        </button>
      </div>

      {/* Grid of Customers */}
      {filteredCustomers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredCustomers.map((c) => (
            <div key={c.id_customer} className="bg-white p-5 rounded-3xl shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-gray-100 hover:border-blue-100 hover:shadow-lg hover:shadow-blue-500/5 transition-all group relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-blue-50 to-transparent rounded-bl-full -z-0 opacity-50 group-hover:opacity-100 transition-opacity"></div>
              
              <div className="flex justify-between items-start mb-4 relative z-10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-100 to-indigo-50 text-blue-600 flex items-center justify-center font-black text-lg shadow-inner">
                  {c.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 backdrop-blur-sm p-1 rounded-xl shadow-sm border border-gray-50">
                  <button onClick={() => handleOpenModal(c)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                    <Edit2 size={14} />
                  </button>
                  <button onClick={() => handleDelete(c.id_customer)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              
              <div className="relative z-10 space-y-1 mb-4">
                <h3 className="font-bold text-gray-900 text-lg truncate">{c.name}</h3>
                <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                  <span className="bg-gray-100 px-2 py-0.5 rounded uppercase tracking-wider text-[9px] font-bold text-gray-500">ID: {c.id_customer}</span>
                  Terdaftar: {new Date(c.createdAt).toLocaleDateString('id-ID')}
                </div>
              </div>

              <div className="space-y-2.5 relative z-10">
                {c.phone && (
                  <div className="flex items-center gap-2.5 text-sm text-gray-600">
                    <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0"><Phone size={14} /></div>
                    <span className="truncate">{c.phone}</span>
                  </div>
                )}
                {c.email && (
                  <div className="flex items-center gap-2.5 text-sm text-gray-600">
                    <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0"><Mail size={14} /></div>
                    <span className="truncate">{c.email}</span>
                  </div>
                )}
                {c.address && (
                  <div className="flex items-start gap-2.5 text-sm text-gray-600">
                    <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0"><MapPin size={14} /></div>
                    <span className="line-clamp-2 leading-tight mt-1">{c.address}</span>
                  </div>
                )}
                {c.notes && (
                  <div className="flex items-start gap-2.5 text-sm text-gray-600">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-500 shrink-0"><FileText size={14} /></div>
                    <span className="line-clamp-2 leading-tight mt-1 text-emerald-700 italic">{c.notes}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center min-h-[40vh] bg-white rounded-3xl border border-gray-100 border-dashed">
          <Users size={64} className="text-gray-200 mb-4" />
          <p className="font-bold text-gray-700 text-lg">Belum Ada Data Pelanggan</p>
          <p className="text-gray-500 text-sm mt-1 max-w-sm text-center">Tambahkan pelanggan secara manual atau tunggu pelanggan memesan secara online.</p>
          <Button onClick={() => handleOpenModal()} className="mt-6" variant="primary">Tambah Pelanggan Pertama</Button>
        </div>
      )}

      {/* Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingCustomer ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}>
        <form className="space-y-4 pt-2" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
          <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100/50 space-y-4">
            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Nama Lengkap <span className="text-red-500">*</span></label>
              <div className="relative">
                <span className="absolute left-3 top-3 text-gray-400"><Users size={16}/></span>
                <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 pl-10 shadow-sm" placeholder="Budi Santoso" required />
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">No. Telepon / WA</label>
                <div className="relative">
                  <span className="absolute left-3 top-3 text-gray-400"><Phone size={16}/></span>
                  <input type="text" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 pl-10 shadow-sm" placeholder="08123456789" />
                </div>
              </div>
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Email</label>
                <div className="relative">
                  <span className="absolute left-3 top-3 text-gray-400"><Mail size={16}/></span>
                  <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 pl-10 shadow-sm" placeholder="budi@email.com" />
                </div>
              </div>
            </div>

            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Alamat Lengkap</label>
              <div className="relative">
                <span className="absolute left-3 top-3 text-gray-400"><MapPin size={16}/></span>
                <textarea rows={2} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 pl-10 shadow-sm resize-none" placeholder="Jl. Raya Ambarawa No. 10"></textarea>
              </div>
            </div>

            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Catatan Khusus</label>
              <div className="relative">
                <span className="absolute left-3 top-3 text-gray-400"><FileText size={16}/></span>
                <input type="text" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 pl-10 shadow-sm" placeholder="Misal: Langganan VIP, Tidak suka pedas" />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4 gap-3 border-t mt-6">
            <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">
              Batal
            </button>
            <button type="submit" className="px-5 py-2.5 text-sm font-bold text-white bg-blue-500 hover:bg-blue-600 rounded-xl shadow-md shadow-blue-500/30 transition-colors">
              Simpan Pelanggan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CustomersPage;
