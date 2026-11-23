import React, { useState, useEffect, useMemo, useRef } from 'react';
import { API_URL } from '../constants';
import { fetchWithAuth } from '../api';
import { compressProductImage } from '../utils/imageCompress';
import Button from '../components/Button';
import Modal from '../components/Modal';
import { Search, Plus, Edit2, Trash2, Package, Tag, AlertCircle, CheckCircle2, XCircle, Image as ImageIcon, Upload, X } from 'lucide-react';

interface Menu {
  id_menu: number;
  name: string;
  categoryName: string;
  price: number;
  costPrice?: number;
  priceTakeaway?: number | null;
  priceDelivery?: number | null;
  priceDineIn?: number | null;
  stock: number;
  trackStock: boolean;
  image?: string | null;
  description?: string | null;
  hasVariants?: boolean;
  variants?: any[] | null;
}

const MenuPage: React.FC = () => {
  const [menus, setMenus] = useState<Menu[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageMeta, setImageMeta] = useState<{ sizeKB: number; originalSizeKB: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState({
    name: '', categoryName: 'Lainnya', price: 0, costPrice: 0, priceTakeaway: '', priceDelivery: '', priceDineIn: '',
    trackStock: false, stock: 0, description: '', image: '',
    hasVariants: false, variants: [] as any[]
  });

  const fetchData = async () => {
    // 1. Baca dari cache agar langsung tampil
    const cachedMenus = localStorage.getItem('adminMenusCache');
    const cachedCategories = localStorage.getItem('adminCategoriesCache');
    
    if (cachedMenus) setMenus(JSON.parse(cachedMenus));
    if (cachedCategories) setCategories(JSON.parse(cachedCategories));
    
    if (!cachedMenus || !cachedCategories) {
      setLoading(true);
    }

    try {
      // 2. Ambil data asli dari server
      const [mRes, cRes] = await Promise.all([
        fetchWithAuth('/api/menus'),
        fetchWithAuth('/api/categories')
      ]);
      
      if (mRes.ok) {
        const freshMenus = await mRes.json();
        const freshStr = JSON.stringify(freshMenus);
        setMenus(freshMenus);
        localStorage.setItem('adminMenusCache', freshStr);
      }
      if (cRes.ok) {
        const freshCat = await cRes.json();
        const freshStr = JSON.stringify(freshCat);
        setCategories(freshCat);
        localStorage.setItem('adminCategoriesCache', freshStr);
      }
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const filteredMenus = useMemo(() => {
    return menus.filter(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()) || m.categoryName.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [menus, searchQuery]);

  const handleOpenModal = (menu: Menu | null = null) => {
    setEditingMenu(menu);
    setImageMeta(null);
    if (menu) {
      let parsedVariants: any[] = [];
      const rawVars = menu.variants;
      if (Array.isArray(rawVars)) {
        parsedVariants = rawVars;
      } else if (typeof rawVars === 'string') {
        try {
          parsedVariants = JSON.parse(rawVars);
        } catch {
          parsedVariants = [];
        }
      }

      setForm({
        name: menu.name,
        categoryName: menu.categoryName || 'Lainnya',
        price: menu.price,
        costPrice: menu.costPrice || 0,
        priceTakeaway: menu.priceTakeaway?.toString() || '',
        priceDelivery: menu.priceDelivery?.toString() || '',
        priceDineIn: menu.priceDineIn?.toString() || '',
        trackStock: menu.trackStock,
        stock: menu.stock,
        description: menu.description || '',
        image: menu.image || '',
        hasVariants: Boolean(menu.hasVariants || parsedVariants.length > 0),
        variants: parsedVariants
      });
    } else {
      setForm({
        name: '', categoryName: 'Lainnya', price: 0, costPrice: 0, priceTakeaway: '', priceDelivery: '', priceDineIn: '',
        trackStock: false, stock: 0, description: '', image: '',
        hasVariants: false, variants: []
      });
    }
    setIsModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const compressed = await compressProductImage(file, 600, 0.78);
      const res = await fetchWithAuth('/api/upload/product-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: compressed.dataUrl, filename: form.name || file.name })
      });
      if (res.ok) {
        const data = await res.json();
        setForm(prev => ({ ...prev, image: data.url }));
        setImageMeta({ sizeKB: data.sizeKB || compressed.sizeKB, originalSizeKB: compressed.originalSizeKB });
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Gagal mengunggah gambar');
      }
    } catch (err: any) {
      alert(err?.message || 'Gagal memproses gambar');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async () => {
    const formattedVariants = form.hasVariants ? form.variants.map(v => ({
      id: v.id || `var_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: v.name?.trim() || '',
      price: Number(v.price || v.priceDineIn || 0),
      costPrice: v.costPrice !== undefined && v.costPrice !== '' ? Number(v.costPrice) : Number(form.costPrice || 0),
      priceDineIn: Number(v.priceDineIn || v.price || 0),
      priceTakeaway: Number(v.priceTakeaway || v.price || 0),
      stock: v.stock !== null && v.stock !== undefined && v.stock !== '' ? Number(v.stock) : null
    })) : null;

    const primaryPrice = form.hasVariants && formattedVariants && formattedVariants.length > 0
      ? formattedVariants[0].price
      : Number(form.price);

    const primaryCostPrice = form.hasVariants && formattedVariants && formattedVariants.length > 0
      ? formattedVariants[0].costPrice
      : Number(form.costPrice || 0);

    const payload = {
      name: form.name,
      categoryName: form.categoryName,
      price: primaryPrice,
      costPrice: primaryCostPrice,
      priceTakeaway: form.priceTakeaway ? Number(form.priceTakeaway) : null,
      priceDelivery: form.priceDelivery ? Number(form.priceDelivery) : null,
      priceDineIn: form.priceDineIn ? Number(form.priceDineIn) : null,
      trackStock: form.trackStock,
      stock: Number(form.stock),
      description: form.description,
      image: form.image,
      hasVariants: Boolean(form.hasVariants && formattedVariants && formattedVariants.length > 0),
      variants: formattedVariants
    };

    try {
      const endpoint = editingMenu ? `/api/menus/${editingMenu.id_menu}` : '/api/menus';
      const res = await fetchWithAuth(endpoint, {
        method: editingMenu ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        localStorage.removeItem('adminMenusCache');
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
    if (!window.confirm('Apakah Anda yakin ingin menghapus produk ini? Tindakan ini tidak dapat dibatalkan.')) return;
    try {
      const res = await fetchWithAuth(`/api/menus/${id}`, { method: 'DELETE' });
      if (res.ok) {
        localStorage.removeItem('adminMenusCache');
        fetchData();
      }
    } catch (err) {
      alert('Gagal menghapus');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500 font-medium">Memuat katalog produk...</p>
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
            placeholder="Cari nama produk atau kategori..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-gray-50 border-none text-gray-900 text-sm rounded-2xl focus:ring-2 focus:ring-emerald-500/20 focus:bg-white block w-full pl-11 p-3 transition-all"
          />
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
        >
          <Plus size={20} />
          Tambah Produk
        </button>
      </div>

      {/* Product Table */}
      <div className="bg-white rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-600">
            <thead className="text-[11px] text-gray-500 uppercase bg-gray-50/80 tracking-wider">
              <tr>
                <th className="px-6 py-5 font-bold rounded-tl-3xl">Info Produk</th>
                <th className="px-6 py-5 font-bold">Kategori</th>
                <th className="px-6 py-5 font-bold">Harga Modal (HPP)</th>
                <th className="px-6 py-5 font-bold">Harga Jual & Margin</th>
                <th className="px-6 py-5 font-bold">Inventaris</th>
                <th className="px-6 py-5 font-bold text-center rounded-tr-3xl">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredMenus.map(menu => (
                <tr key={menu.id_menu} className="bg-white hover:bg-emerald-50/30 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      {menu.image ? (
                        <img src={menu.image} alt={menu.name} className="w-12 h-12 rounded-xl object-cover border border-gray-100 shadow-sm" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-gray-50 flex items-center justify-center border border-gray-100 text-gray-400">
                          <Package size={20} />
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-gray-900 text-[15px]">{menu.name}</p>
                        {menu.description && <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[200px]">{menu.description}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700">
                      <Tag size={12} />
                      {menu.categoryName}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {(menu.costPrice || 0) > 0 ? (
                      <span className="font-semibold text-gray-700">Rp {(menu.costPrice || 0).toLocaleString('id-ID')}</span>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">Belum diisi</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      <span className="font-bold text-gray-900">Rp {menu.price.toLocaleString('id-ID')}</span>
                      {(menu.costPrice || 0) > 0 && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md w-fit ${
                          menu.price - (menu.costPrice || 0) >= 0 ? 'text-emerald-700 bg-emerald-50' : 'text-red-700 bg-red-50'
                        }`}>
                          Laba Rp {(menu.price - (menu.costPrice || 0)).toLocaleString('id-ID')} ({menu.price > 0 ? Math.round(((menu.price - (menu.costPrice || 0)) / menu.price) * 100) : 0}%)
                        </span>
                      )}
                      {menu.hasVariants && menu.variants && menu.variants.length > 0 ? (
                        <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 px-2 py-0.5 rounded-md w-fit">
                          {menu.variants.length} Varian Menu
                        </span>
                      ) : (menu.priceTakeaway || menu.priceDineIn) && (
                        <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md w-fit">Multi-Harga Aktif</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {menu.trackStock ? (
                      <div className="flex items-center gap-2">
                        {menu.stock > 10 ? (
                          <span className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg font-bold text-xs">
                            <CheckCircle2 size={14} /> {menu.stock} Tersisa
                          </span>
                        ) : menu.stock > 0 ? (
                          <span className="flex items-center gap-1.5 text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg font-bold text-xs">
                            <AlertCircle size={14} /> {menu.stock} Menipis!
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-red-700 bg-red-50 px-2.5 py-1 rounded-lg font-bold text-xs">
                            <XCircle size={14} /> Habis
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400 text-xs font-medium flex items-center gap-1 italic"><Package size={14}/> Tidak Dilacak</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => handleOpenModal(menu)} className="p-2 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded-xl transition-all" title="Edit">
                        <Edit2 size={18} />
                      </button>
                      <button onClick={() => handleDelete(menu.id_menu)} className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all" title="Hapus">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredMenus.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-gray-500">
                    <div className="flex flex-col items-center">
                      <Package size={48} className="text-gray-200 mb-3" />
                      <p className="font-medium text-gray-600">Produk tidak ditemukan.</p>
                      <p className="text-sm">Coba sesuaikan kata kunci pencarian Anda atau tambah produk baru.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingMenu ? 'Edit Data Produk' : 'Tambah Produk Baru'}>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
          
          <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 space-y-4">
            <h4 className="text-xs font-bold text-emerald-600 uppercase tracking-widest flex items-center gap-2"><Package size={14}/> Info Dasar</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Nama Produk <span className="text-red-500">*</span></label>
                <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 shadow-sm" required placeholder="Misal: Soto Ayam" />
              </div>
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Kategori <span className="text-red-500">*</span></label>
                <select value={form.categoryName} onChange={e => setForm({ ...form, categoryName: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 shadow-sm">
                  {categories.map(c => <option key={c.id_category} value={c.name}>{c.name}</option>)}
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Deskripsi Singkat</label>
              <textarea rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 shadow-sm resize-none" placeholder="Deskripsi menu untuk pelanggan..."></textarea>
            </div>
            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700 flex items-center gap-1.5">
                <ImageIcon size={14} className="text-gray-400"/> Foto Produk
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <div className="flex items-start gap-4">
                <div
                  onClick={() => !uploadingImage && fileInputRef.current?.click()}
                  className="w-24 h-24 rounded-2xl bg-white border-2 border-dashed border-gray-200 hover:border-emerald-400 flex items-center justify-center overflow-hidden cursor-pointer relative shrink-0 group transition-all"
                >
                  {form.image ? (
                    <>
                      <img src={form.image} alt={form.name || 'Preview'} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setForm({ ...form, image: '' });
                          setImageMeta(null);
                        }}
                        className="absolute top-1 right-1 w-6 h-6 bg-white/90 hover:bg-red-500 hover:text-white text-gray-600 rounded-full flex items-center justify-center shadow"
                        title="Hapus Foto"
                      >
                        <X size={12} />
                      </button>
                    </>
                  ) : uploadingImage ? (
                    <div className="w-6 h-6 border-2 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
                  ) : (
                    <div className="text-center p-2">
                      <Upload size={18} className="text-gray-400 mx-auto mb-1" />
                      <span className="text-[10px] font-bold text-gray-400 block">Upload</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 hover:border-emerald-500 hover:text-emerald-600 rounded-xl text-xs font-bold text-gray-700 transition-all shadow-xs disabled:opacity-50"
                  >
                    <Upload size={14} />
                    {uploadingImage ? 'Mengompresi WebP...' : form.image ? 'Ganti Foto dari Perangkat' : 'Pilih Foto dari Perangkat'}
                  </button>
                  <p className="text-[11px] text-gray-500">
                    Otomatis di-resize (maks 600px) &amp; dikompresi ke <b>WebP</b> agar hemat penyimpanan.
                    {imageMeta && (
                      <span className="ml-1 text-emerald-600 font-bold">
                        ({imageMeta.sizeKB} KB{imageMeta.originalSizeKB > imageMeta.sizeKB ? ` dari ${imageMeta.originalSizeKB} KB` : ''})
                      </span>
                    )}
                  </p>
                  <input
                    type="text"
                    value={form.image.startsWith('data:image/') ? '' : form.image}
                    onChange={e => setForm({ ...form, image: e.target.value })}
                    className="bg-white border border-gray-200 text-gray-900 text-xs rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2"
                    placeholder="Atau tempel URL gambar eksternal (opsional)..."
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Varian Menu Section */}
          <div className="bg-blue-50/40 p-4 rounded-2xl border border-blue-100 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-blue-700 uppercase tracking-widest flex items-center gap-2">
                  <Tag size={14}/> Varian Menu & Harga
                </h4>
                <p className="text-[11px] text-gray-500 mt-0.5">Contoh: Dengan Nasi / Tanpa Nasi</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={form.hasVariants} 
                  onChange={e => {
                    const isChecked = e.target.checked;
                    let nextVariants = form.variants;
                    if (isChecked && (!nextVariants || nextVariants.length === 0)) {
                      nextVariants = [
                        { id: `var_${Date.now()}_1`, name: 'Dengan Nasi', price: form.price || 15000, priceDineIn: form.price || 15000, priceTakeaway: form.price || 15000 },
                        { id: `var_${Date.now()}_2`, name: 'Tanpa Nasi', price: Math.max(0, (form.price || 15000) - 3000), priceDineIn: '', priceTakeaway: '' }
                      ];
                    }
                    setForm({ ...form, hasVariants: isChecked, variants: nextVariants });
                  }} 
                  className="sr-only peer" 
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {form.hasVariants && (
              <div className="space-y-3 pt-1 animate-in fade-in duration-200">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForm({
                        ...form,
                        variants: [
                          ...form.variants,
                          { id: `var_${Date.now()}`, name: '', price: form.price || '', priceDineIn: '', priceTakeaway: '' }
                        ]
                      });
                    }}
                    className="text-xs font-bold text-blue-600 bg-white border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
                  >
                    + Tambah Varian
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForm({
                        ...form,
                        variants: [
                          { id: `var_${Date.now()}_1`, name: 'Dengan Nasi', price: form.price || 15000, priceDineIn: form.price || 15000, priceTakeaway: form.price || 15000 },
                          { id: `var_${Date.now()}_2`, name: 'Tanpa Nasi', price: Math.max(0, (form.price || 15000) - 3000), priceDineIn: '', priceTakeaway: '' }
                        ]
                      });
                    }}
                    className="text-xs font-bold text-gray-600 bg-white border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Preset: Porsi Nasi
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {form.variants.map((v, i) => (
                    <div key={v.id || i} className="bg-white p-3 rounded-xl border border-gray-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-700">Varian #{i + 1}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setForm({ ...form, variants: form.variants.filter((_, idx) => idx !== i) });
                          }}
                          className="text-red-400 hover:text-red-600 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <input
                          type="text"
                          placeholder="Nama (misal: Dengan Nasi)"
                          value={v.name}
                          onChange={e => {
                            const updated = [...form.variants];
                            updated[i] = { ...updated[i], name: e.target.value };
                            setForm({ ...form, variants: updated });
                          }}
                          className="bg-gray-50 border border-gray-200 text-xs rounded-lg p-2 font-bold"
                          required
                        />
                        <input
                          type="number"
                          placeholder="Modal (HPP)"
                          value={v.costPrice ?? ''}
                          onChange={e => {
                            const updated = [...form.variants];
                            updated[i] = { ...updated[i], costPrice: e.target.value };
                            setForm({ ...form, variants: updated });
                          }}
                          className="bg-amber-50/50 border border-amber-200 text-xs rounded-lg p-2 font-bold"
                        />
                        <input
                          type="number"
                          placeholder="Harga Dine-In"
                          value={v.priceDineIn || v.price}
                          onChange={e => {
                            const updated = [...form.variants];
                            updated[i] = { ...updated[i], price: e.target.value, priceDineIn: e.target.value };
                            setForm({ ...form, variants: updated });
                          }}
                          className="bg-gray-50 border border-gray-200 text-xs rounded-lg p-2 font-bold"
                          required
                        />
                        <input
                          type="number"
                          placeholder="Harga Takeaway"
                          value={v.priceTakeaway || v.price}
                          onChange={e => {
                            const updated = [...form.variants];
                            updated[i] = { ...updated[i], priceTakeaway: e.target.value };
                            setForm({ ...form, variants: updated });
                          }}
                          className="bg-gray-50 border border-gray-200 text-xs rounded-lg p-2 font-bold"
                        />
                        <input
                          type="number"
                          placeholder="Stok (opsional)"
                          value={v.stock !== null && v.stock !== undefined ? v.stock : ''}
                          onChange={e => {
                            const updated = [...form.variants];
                            updated[i] = { ...updated[i], stock: e.target.value };
                            setForm({ ...form, variants: updated });
                          }}
                          className="bg-gray-50 border border-gray-200 text-xs rounded-lg p-2 font-bold"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!form.hasVariants && (
            <div className="bg-emerald-50/30 p-4 rounded-2xl border border-emerald-100 space-y-4">
              <h4 className="text-xs font-bold text-emerald-600 uppercase tracking-widest flex items-center gap-2"><Tag size={14}/> Penetapan Harga & Modal (HPP)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5 text-sm font-semibold text-gray-700">Harga Modal / HPP per Porsi <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-amber-600 text-sm font-bold">Rp</span>
                    <input type="number" min={0} value={form.costPrice} onChange={e => setForm({ ...form, costPrice: Number(e.target.value) })} className="bg-white border border-amber-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 block w-full p-2.5 pl-10 shadow-sm font-bold" placeholder="Misal: 8000" />
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">Hanya untuk laporan akuntansi (tidak tampil di kasir).</p>
                </div>
                <div>
                  <label className="block mb-1.5 text-sm font-semibold text-gray-700">Harga Jual Utama <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-gray-500 text-sm font-bold">Rp</span>
                    <input type="number" min={0} value={form.price} onChange={e => setForm({ ...form, price: Number(e.target.value) })} className="bg-white border border-emerald-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 block w-full p-2.5 pl-10 shadow-sm font-bold" required />
                  </div>
                  {form.price > 0 && (
                    <p className={`text-[11px] font-bold mt-1 ${form.price - form.costPrice >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      Estimasi Laba Kotor: Rp {(form.price - form.costPrice).toLocaleString('id-ID')} ({Math.round(((form.price - form.costPrice) / form.price) * 100)}%)
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-xs font-medium text-gray-600">Dine-in (Di Tempat)</label>
                  <input type="number" value={form.priceDineIn} onChange={e => setForm({ ...form, priceDineIn: e.target.value })} className="bg-white border border-gray-200 text-sm rounded-lg w-full p-2" placeholder="Sama dg default" />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-medium text-gray-600">Takeaway (Bungkus)</label>
                  <input type="number" value={form.priceTakeaway} onChange={e => setForm({ ...form, priceTakeaway: e.target.value })} className="bg-white border border-gray-200 text-sm rounded-lg w-full p-2" placeholder="Sama dg default" />
                </div>
              </div>
            </div>
          )}

          <div className="bg-orange-50/30 p-4 rounded-2xl border border-orange-100 space-y-4">
            <h4 className="text-xs font-bold text-orange-600 uppercase tracking-widest flex items-center gap-2"><AlertCircle size={14}/> Manajemen Inventaris</h4>
            <div className="flex items-center gap-3">
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" checked={form.trackStock} onChange={e => setForm({ ...form, trackStock: e.target.checked })} className="sr-only peer" />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500"></div>
              </label>
              <span className="text-sm font-semibold text-gray-700">Lacak Stok Otomatis</span>
            </div>
            
            {form.trackStock && (
              <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Jumlah Stok Saat Ini</label>
                <input type="number" value={form.stock} onChange={e => setForm({ ...form, stock: Number(e.target.value) })} className="bg-white border border-orange-200 text-gray-900 text-sm rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500 block w-full p-2.5 shadow-sm max-w-[200px]" />
                <p className="text-xs text-gray-500 mt-2 flex items-center gap-1"><Info size={12}/> Stok akan berkurang otomatis saat terjadi penjualan.</p>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-4 gap-3 border-t mt-6">
            <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">
              Batal
            </button>
            <button type="submit" className="px-5 py-2.5 text-sm font-bold text-white bg-emerald-500 hover:bg-emerald-600 rounded-xl shadow-md shadow-emerald-500/30 transition-colors">
              {editingMenu ? 'Simpan Perubahan' : 'Tambah Produk'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// Quick helper for Info icon
const Info = ({size}: {size:number}) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>;

export default MenuPage;