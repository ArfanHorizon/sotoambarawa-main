import React, { useState, useEffect } from 'react';
import { API_URL } from '../constants';
import Button from '../components/Button';
import Modal from '../components/Modal';
import PencilIcon from '../components/icons/PencilIcon';
import TrashIcon from '../components/icons/TrashIcon';

interface Menu {
  id_menu: number;
  name: string;
  categoryName: string;
  price: number;
  priceTakeaway?: number | null;
  priceDelivery?: number | null;
  priceDineIn?: number | null;
  stock: number;
  trackStock: boolean;
  image?: string | null;
  description?: string | null;
}

const MenuPage: React.FC = () => {
  const [menus, setMenus] = useState<Menu[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
  const [form, setForm] = useState({
    name: '', categoryName: 'Lainnya', price: 0, priceTakeaway: '', priceDelivery: '', priceDineIn: '',
    trackStock: true, stock: 0, description: ''
  });

  const fetchData = async () => {
    try {
      const [mRes, cRes] = await Promise.all([
        fetch(`${API_URL}/api/menus`),
        fetch(`${API_URL}/api/categories`)
      ]);
      if (mRes.ok) setMenus(await mRes.json());
      if (cRes.ok) setCategories(await cRes.json());
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleOpenModal = (menu: Menu | null = null) => {
    setEditingMenu(menu);
    if (menu) {
      setForm({
        name: menu.name,
        categoryName: menu.categoryName || 'Lainnya',
        price: menu.price,
        priceTakeaway: menu.priceTakeaway?.toString() || '',
        priceDelivery: menu.priceDelivery?.toString() || '',
        priceDineIn: menu.priceDineIn?.toString() || '',
        trackStock: menu.trackStock,
        stock: menu.stock,
        description: menu.description || ''
      });
    } else {
      setForm({ name: '', categoryName: 'Lainnya', price: 0, priceTakeaway: '', priceDelivery: '', priceDineIn: '', trackStock: true, stock: 0, description: '' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    const payload = {
      name: form.name,
      categoryName: form.categoryName,
      price: Number(form.price),
      priceTakeaway: form.priceTakeaway ? Number(form.priceTakeaway) : null,
      priceDelivery: form.priceDelivery ? Number(form.priceDelivery) : null,
      priceDineIn: form.priceDineIn ? Number(form.priceDineIn) : null,
      trackStock: form.trackStock,
      stock: Number(form.stock),
      description: form.description,
    };

    try {
      const url = editingMenu ? `${API_URL}/api/menus/${editingMenu.id_menu}` : `${API_URL}/api/menus`;
      const res = await fetch(url, {
        method: editingMenu ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setIsModalOpen(false);
        fetchData();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Gagal menyimpan');
      }
    } catch (err) {
      alert('Gagal menyimpan produk');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus produk ini?')) return;
    try {
      const res = await fetch(`${API_URL}/api/menus/${id}`, { method: 'DELETE' });
      if (res.ok) fetchData();
    } catch (err) {
      alert('Gagal menghapus');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><p className="text-gray-400 text-sm">Memuat data produk...</p></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end items-center">
        <Button onClick={() => handleOpenModal()}>+ Tambah Produk</Button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm text-left text-gray-600">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50">
            <tr>
              <th className="px-6 py-4 font-semibold">Nama Produk</th>
              <th className="px-6 py-4 font-semibold">Kategori</th>
              <th className="px-6 py-4 font-semibold">Harga</th>
              <th className="px-6 py-4 font-semibold">Stok</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {menus.map(menu => (
              <tr key={menu.id_menu} className="bg-white border-b hover:bg-gray-50">
                <th scope="row" className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">{menu.name}</th>
                <td className="px-6 py-4">{menu.categoryName}</td>
                <td className="px-6 py-4">Rp {menu.price.toLocaleString('id-ID')}</td>
                <td className="px-6 py-4">{menu.trackStock ? menu.stock : '∞'}</td>
                <td className="px-6 py-4">
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
                    !menu.trackStock || menu.stock > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {!menu.trackStock || menu.stock > 0 ? 'Tersedia' : 'Habis'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center justify-center space-x-2">
                    <button onClick={() => handleOpenModal(menu)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-100 rounded-full transition-colors">
                      <PencilIcon className="w-4 h-4"/>
                    </button>
                    <button onClick={() => handleDelete(menu.id_menu)} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-100 rounded-full transition-colors">
                      <TrashIcon className="w-4 h-4"/>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {menus.length === 0 && (
              <tr><td colSpan={6} className="text-center py-10 text-gray-500">Belum ada produk.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingMenu ? 'Edit Produk' : 'Tambah Produk Baru'}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-900">Nama Produk</label>
            <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5" required />
          </div>
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-900">Kategori</label>
            <select value={form.categoryName} onChange={e => setForm({ ...form, categoryName: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5">
              {categories.map(c => <option key={c.id_category} value={c.name}>{c.name}</option>)}
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-900">Harga Default</label>
              <input type="number" value={form.price} onChange={e => setForm({ ...form, price: Number(e.target.value) })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5" required />
            </div>
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-900">Stok</label>
              <input type="number" value={form.stock} onChange={e => setForm({ ...form, stock: Number(e.target.value) })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5" />
            </div>
          </div>
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-900">Deskripsi</label>
            <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-green-500 focus:border-green-500 block w-full p-2.5" placeholder="Opsional" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" checked={form.trackStock} onChange={e => setForm({ ...form, trackStock: e.target.checked })} className="w-4 h-4 text-green-600 rounded" />
            <label className="text-sm font-medium text-gray-900">Lacak Stok</label>
          </div>
          <div className="flex justify-end pt-4 space-x-3 border-t mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default MenuPage;