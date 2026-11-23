import { useState, useEffect, useRef } from 'react'
import { ChevronLeft, Image as ImageIcon, ChevronRight, Search, Plus, X, BarChart3, History, AlertCircle, Trash2, Tag, DollarSign, Package, Layers, Sparkles, Upload } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'
import { compressProductImage } from '../utils/imageCompress'
import UIModal from '../components/UIModal'

export default function AddProduct({ onBack, categories, onRefreshCategories, initialData, hideHeader = false }) {
  const isEdit = !!initialData;
  const [activeTab, setActiveTab] = useState('informasi');
  const [loading, setLoading] = useState(false);
  const [modalConfig, setModalConfig] = useState(null);
  
  // UI States
  const [view, setView] = useState('form'); 
  const [showMultiPrice, setShowMultiPrice] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Helper for currency formatting
  const formatRupiah = (val) => {
    if (!val) return '';
    const number = val.toString().replace(/[^0-9]/g, '');
    if (!number) return '';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(number);
  };

  const cleanNumber = (val) => {
    if (!val) return '';
    return val.toString().replace(/[^0-9]/g, '');
  };

  // Form States
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [prices, setPrices] = useState({ takeaway: '', delivery: '', dinein: '' });
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageMeta, setImageMeta] = useState(null);
  const fileInputRef = useRef(null);
  const [categorySearch, setCategorySearch] = useState('');

  // Stock States
  const [trackStock, setTrackStock] = useState(false);
  const [currentStock, setCurrentStock] = useState(0); 
  const [minStock, setMinStock] = useState('0');
  const [stockAdjustmentType, setStockAdjustmentType] = useState('Penambahan Stok');
  const [stockAdjustmentAmount, setStockAdjustmentAmount] = useState('');
  const [stockNotes, setStockNotes] = useState('');
  const [stockLogs, setStockLogs] = useState([]);

  // New Category State
  const [newCatName, setNewCatName] = useState('');

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setPrice(initialData.price?.toString() || '');
      setCostPrice(initialData.costPrice ? initialData.costPrice.toString() : '');
      setPrices({
        takeaway: initialData.priceTakeaway?.toString() || '',
        delivery: initialData.priceDelivery?.toString() || '',
        dinein: initialData.priceDineIn?.toString() || ''
      });
      setShowMultiPrice(!!(initialData.priceTakeaway || initialData.priceDelivery || initialData.priceDineIn));
      
      const rawVars = initialData.variants;
      let parsedVars = [];
      if (Array.isArray(rawVars)) {
        parsedVars = rawVars;
      } else if (typeof rawVars === 'string') {
        try {
          parsedVars = JSON.parse(rawVars);
        } catch {
          parsedVars = [];
        }
      }
      setHasVariants(Boolean(initialData.hasVariants || parsedVars.length > 0));
      setVariants(parsedVars);

      setSelectedCategory(categories.find(c => c.id_category === initialData.id_category) || null);
      setDescription(initialData.description || '');
      setImage(initialData.image || '');
      setTrackStock(initialData.trackStock || false);
      setCurrentStock(initialData.stock || 0);
      setMinStock(initialData.minStock?.toString() || '0');
      fetchStockHistory(initialData.id_menu);
    }
  }, [initialData, categories]);

  const handleAddVariant = (varName = '', varPrice = '', dineIn = '', takeaway = '', stock = '') => {
    setVariants(prev => [
      ...prev,
      {
        id: `var_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        name: varName,
        price: varPrice || '',
        priceDineIn: dineIn || varPrice || '',
        priceTakeaway: takeaway || varPrice || '',
        stock: stock || ''
      }
    ]);
  };

  const handleUpdateVariant = (id, field, value) => {
    setVariants(prev => prev.map(v => v.id === id ? { ...v, [field]: value } : v));
  };

  const handleUpdateVariantMulti = (id, updates) => {
    setVariants(prev => prev.map(v => v.id === id ? { ...v, ...updates } : v));
  };

  const handleRemoveVariant = (id) => {
    setVariants(prev => prev.filter(v => v.id !== id));
  };

  const handleApplyPreset = (type) => {
    const baseP = price ? cleanNumber(price) : '15000';
    if (type === 'nasi') {
      const p1 = baseP;
      const p2 = Math.max(0, parseInt(baseP) - 3000).toString();
      setVariants([
        { id: `var_${Date.now()}_1`, name: 'Dengan Nasi', price: p1, priceDineIn: p1, priceTakeaway: p1, stock: '' },
        { id: `var_${Date.now()}_2`, name: 'Tanpa Nasi', price: p2, priceDineIn: p2, priceTakeaway: p2, stock: '' }
      ]);
    } else if (type === 'ukuran') {
      const p1 = baseP;
      const p2 = (parseInt(baseP) + 5000).toString();
      setVariants([
        { id: `var_${Date.now()}_1`, name: 'Porsi Biasa', price: p1, priceDineIn: p1, priceTakeaway: p1, stock: '' },
        { id: `var_${Date.now()}_2`, name: 'Porsi Jumbo', price: p2, priceDineIn: p2, priceTakeaway: p2, stock: '' }
      ]);
    } else if (type === 'suhu') {
      setVariants([
        { id: `var_${Date.now()}_1`, name: 'Panas / Hangat', price: baseP, priceDineIn: baseP, priceTakeaway: baseP, stock: '' },
        { id: `var_${Date.now()}_2`, name: 'Dingin / Es', price: baseP, priceDineIn: baseP, priceTakeaway: baseP, stock: '' }
      ]);
    }
  };

  const fetchStockHistory = async (id) => {
    try {
      const res = await fetchWithAuth(`/api/menus/${id}/stock-logs`);
      if (res.ok) setStockLogs(await res.json());
    } catch (e) { console.error("Failed to fetch logs", e); }
  };

  const calculateFinalStock = () => {
    const adj = parseInt(stockAdjustmentAmount) || 0;
    if (stockAdjustmentType === 'Penambahan Stok') return currentStock + adj;
    if (stockAdjustmentType === 'Pengurangan Stok') return Math.max(0, currentStock - adj);
    if (stockAdjustmentType === 'Hitung Ulang Stok') return adj;
    return currentStock;
  };

  const finalStockPreview = calculateFinalStock();

  const showWarn = (message) => {
    setModalConfig({
      type: 'warning',
      title: 'Validasi Produk',
      message,
      confirmText: 'Mengerti',
      onConfirm: () => setModalConfig(null)
    });
  };

  const handleSaveProduct = async () => {
    if (!name) {
      showWarn("Nama produk harus diisi!");
      return;
    }

    if (hasVariants) {
      if (variants.length === 0) {
        showWarn("Tambahkan minimal 1 varian menu!");
        return;
      }
      for (const v of variants) {
        if (!v.name || !v.name.trim()) {
          showWarn("Nama setiap varian harus diisi!");
          return;
        }
        if (!v.price && !v.priceDineIn) {
          showWarn(`Harga untuk varian "${v.name}" harus diisi!`);
          return;
        }
      }
    } else {
      if (!price && !showMultiPrice) {
        showWarn("Harga produk harus diisi!");
        return;
      }
    }
    
    setLoading(true);
    try {
      const getNum = (val) => {
        if (!val) return 0;
        const cleaned = val.toString().replace(/[^0-9]/g, '');
        return cleaned ? parseInt(cleaned) : 0;
      };

      const formattedVariants = hasVariants ? variants.map(v => ({
        id: v.id || `var_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        name: v.name.trim(),
        price: getNum(v.price || v.priceDineIn),
        costPrice: v.costPrice ? getNum(v.costPrice) : getNum(costPrice),
        priceDineIn: v.priceDineIn ? getNum(v.priceDineIn) : getNum(v.price),
        priceTakeaway: v.priceTakeaway ? getNum(v.priceTakeaway) : (v.priceDineIn ? getNum(v.priceDineIn) : getNum(v.price)),
        stock: v.stock ? getNum(v.stock) : null
      })) : null;
      
      const primaryPrice = hasVariants && formattedVariants?.length > 0
        ? formattedVariants[0].price
        : getNum(price);

      const primaryCostPrice = hasVariants && formattedVariants?.length > 0
        ? formattedVariants[0].costPrice
        : getNum(costPrice);

      const hasActualVars = Boolean(hasVariants && formattedVariants && formattedVariants.length > 0);

      const payload = {
        name,
        id_category: selectedCategory?.id_category ? Number(selectedCategory.id_category) : null,
        categoryName: selectedCategory?.name || 'Lainnya',
        price: primaryPrice,
        costPrice: primaryCostPrice,
        priceTakeaway: showMultiPrice ? getNum(prices.takeaway) : null,
        priceDelivery: showMultiPrice ? getNum(prices.delivery) : null,
        priceDineIn: showMultiPrice ? getNum(prices.dinein) : null,
        trackStock,
        stock: Number(finalStockPreview),
        minStock: Number(minStock) || 0,
        image: image || null,
        description,
        hasVariants: hasActualVars,
        variants: hasActualVars ? formattedVariants : null,
        adjustmentType: stockAdjustmentAmount ? stockAdjustmentType : null,
        adjustmentAmount: stockAdjustmentAmount ? Number(stockAdjustmentAmount) : null,
        adjustmentNotes: stockNotes
      };

      const url = isEdit ? `/api/menus/${initialData.id_menu}` : '/api/menus';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        localStorage.removeItem('menusCache');
        onBack();
      } else {
        const errorData = await res.json().catch(() => ({}));
        setModalConfig({
          type: 'danger',
          title: 'Gagal Menyimpan',
          message: errorData.error || 'Server menolak penyimpanan produk.',
          confirmText: 'Tutup',
          onConfirm: () => setModalConfig(null)
        });
      }
    } catch (err) {
      setModalConfig({
        type: 'danger',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server.',
        confirmText: 'Tutup',
        onConfirm: () => setModalConfig(null)
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = () => {
    setModalConfig({
      type: 'confirm',
      title: 'Hapus Produk',
      message: `Apakah Anda yakin ingin menghapus produk "${name}"?`,
      confirmText: 'Hapus',
      cancelText: 'Batal',
      onConfirm: async () => {
        setModalConfig(null);
        setLoading(true);
        try {
          const res = await fetchWithAuth(`/api/menus/${initialData.id_menu}`, { method: 'DELETE' });
          if (res.ok) {
            localStorage.removeItem('menusCache');
            onBack();
          } else {
            setModalConfig({
              type: 'danger',
              title: 'Gagal Menghapus',
              message: 'Tidak dapat menghapus produk.',
              confirmText: 'Tutup',
              onConfirm: () => setModalConfig(null)
            });
          }
        } catch (e) {
          setModalConfig({
            type: 'danger',
            title: 'Kesalahan Jaringan',
            message: 'Gagal menghubungi server.',
            confirmText: 'Tutup',
            onConfirm: () => setModalConfig(null)
          });
        } finally {
          setLoading(false);
        }
      },
      onCancel: () => setModalConfig(null)
    });
  };

  const handleSaveCategory = async () => {
    if (!newCatName) return;
    try {
      const res = await fetchWithAuth('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName })
      });
      if (res.ok) {
        setNewCatName('');
        onRefreshCategories();
        setView('select-category');
      } else {
        setModalConfig({
          type: 'danger',
          title: 'Gagal Membuat Kategori',
          message: 'Server menolak pembuatan kategori baru.',
          confirmText: 'Tutup',
          onConfirm: () => setModalConfig(null)
        });
      }
    } catch (e) {
      setModalConfig({
        type: 'danger',
        title: 'Kesalahan Jaringan',
        message: 'Gagal menghubungi server.',
        confirmText: 'Tutup',
        onConfirm: () => setModalConfig(null)
      });
    }
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const compressed = await compressProductImage(file, 600, 0.78);
      const res = await fetchWithAuth('/api/upload/product-image', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: compressed.dataUrl, filename: name || file.name })
      });
      if (res.ok) {
        const data = await res.json();
        setImage(data.url);
        setImageMeta({ sizeKB: data.sizeKB || compressed.sizeKB, originalSizeKB: compressed.originalSizeKB });
      } else {
        const err = await res.json().catch(() => ({}));
        showWarn(err.error || 'Gagal mengunggah foto produk.');
      }
    } catch (err) {
      showWarn(err.message || 'Gagal memproses gambar produk.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (view === 'select-category') {
    const filteredCats = categories.filter(c => c.name.toLowerCase().includes(categorySearch.toLowerCase()));
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-2xl relative">
        <header className="flex items-center px-5 py-4 bg-white border-b border-gray-100 shrink-0">
          <button onClick={() => setView('form')} className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-lg tracking-tight ml-2">Pilih Kategori</h1>
        </header>
        <div className="p-5 border-b border-gray-100 shrink-0">
          <div className="relative group">
            <Search className="absolute left-4 top-3.5 text-gray-300 group-focus-within:text-[#001D3D] transition-colors" size={18} />
            <input 
              type="text" placeholder="Cari kategori..." value={categorySearch}
              onChange={(e) => setCategorySearch(e.target.value)}
              className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-3.5 pl-11 pr-4 text-sm outline-none focus:bg-white focus:border-[#001D3D] transition-all font-bold"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-2">
          {filteredCats.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center px-8 opacity-40">
              <Tag size={48} className="mb-4 text-gray-200" />
              <p className="text-sm font-black uppercase tracking-widest">Kategori Tidak Ditemukan</p>
            </div>
          ) : (
            filteredCats.map(cat => (
              <button key={cat.id_category} onClick={() => { setSelectedCategory(cat); setView('form'); }}
                className="w-full flex items-center justify-between p-4 bg-white rounded-2xl border border-gray-100 hover:border-[#001D3D] hover:bg-blue-50/30 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center group-hover:bg-white transition-colors">
                    <Tag size={18} className="text-gray-400 group-hover:text-[#001D3D]" />
                  </div>
                  <span className="font-bold text-sm text-gray-700">{cat.name}</span>
                </div>
                <ChevronRight size={18} className="text-gray-300" />
              </button>
            ))
          )}
        </div>
        <div className="p-5 border-t border-gray-100 shrink-0">
           <button onClick={() => setView('create-category')} className="w-full bg-[#001D3D] text-white font-black text-xs tracking-widest py-4 rounded-2xl shadow-xl shadow-blue-900/10 uppercase active:scale-95 transition-all">
             + Tambah Kategori Baru
           </button>
        </div>
        {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
      </div>
    );
  }

  if (view === 'create-category') {
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-2xl relative">
        <header className="flex items-center px-5 py-4 bg-white border-b border-gray-100 shrink-0">
          <button onClick={() => setView('select-category')} className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-lg tracking-tight ml-2">Buat Kategori</h1>
        </header>
        <div className="p-6 sm:p-8 space-y-6 sm:space-y-8">
           <div className="w-16 h-16 sm:w-20 sm:h-20 bg-blue-50 rounded-2xl sm:rounded-[2rem] flex items-center justify-center mx-auto mb-4">
              <Tag size={36} className="text-[#001D3D]" />
           </div>
           <div className="text-center mb-6">
             <h2 className="font-black text-xl sm:text-2xl text-gray-900 tracking-tight">Kategori Baru</h2>
             <p className="text-xs sm:text-sm text-gray-400 mt-1.5 font-medium leading-relaxed">Berikan nama yang unik untuk kategori menu baru Anda.</p>
           </div>
           <div>
              <label className="block text-[10px] text-gray-400 mb-2 font-black uppercase tracking-widest px-1">Nama Kategori</label>
              <input autoFocus type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Contoh: Minuman Segar" className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 sm:p-5 text-sm font-bold outline-none focus:bg-white focus:border-[#001D3D] transition-all text-center"
              />
           </div>
        </div>
        <div className="mt-auto p-5">
           <button onClick={handleSaveCategory} className="w-full bg-[#001D3D] text-white font-black text-xs tracking-widest py-4 rounded-2xl shadow-xl shadow-blue-900/10 uppercase active:scale-95 transition-all">
             SIMPAN KATEGORI
           </button>
        </div>
        {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
      </div>
    );
  }

  if (view === 'select-adjustment') {
    const types = ['Penambahan Stok', 'Pengurangan Stok', 'Hitung Ulang Stok'];
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-2xl relative">
        <header className="flex items-center px-5 py-4 bg-white border-b border-gray-100 shrink-0">
          <button onClick={() => setView('form')} className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-lg tracking-tight ml-2">Penyesuaian Stok</h1>
        </header>
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-3">
          {types.map(t => (
            <button key={t} onClick={() => { setStockAdjustmentType(t); setView('form'); }}
              className="w-full flex items-center justify-between p-5 bg-white border border-gray-100 rounded-2xl hover:border-[#001D3D] hover:bg-blue-50/30 transition-all font-bold text-sm"
            >
              {t}
              <ChevronRight size={18} className="text-gray-300" />
            </button>
          ))}
        </div>
        {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
      </div>
    );
  }

  if (view === 'view-history') {
    return (
      <div className="flex flex-col h-full w-full bg-gray-50 text-gray-900 font-sans mx-auto max-w-2xl relative">
        <header className="flex items-center px-5 py-4 bg-white border-b border-gray-100 shrink-0">
          <button onClick={() => setView('form')} className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-lg tracking-tight ml-2">Riwayat Stok</h1>
        </header>
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4">
          {stockLogs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-8 opacity-40 py-20 bg-white rounded-[2rem] border border-dashed border-gray-200">
              <History size={48} className="mb-4 text-gray-200" />
              <p className="text-sm font-black uppercase tracking-widest text-gray-400">Belum Ada Riwayat</p>
            </div>
          ) : (
             stockLogs.map((log, idx) => (
               <div key={idx} className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                  <div className="flex justify-between items-start mb-3">
                     <span className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full ${
                       log.type === 'Penambahan' || log.type === 'Stok Awal' ? 'bg-emerald-50 text-emerald-600' : 
                       log.type === 'Pengurangan' || log.type === 'Penjualan' ? 'bg-rose-50 text-rose-600' :
                       'bg-blue-50 text-blue-600'
                     }`}>
                       {log.type}
                     </span>
                     <span className="text-[10px] text-gray-300 font-bold uppercase tracking-wider">
                       {new Date(log.createdAt).toLocaleString('id-ID', {day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit'})}
                     </span>
                  </div>
                  <div className="flex justify-between items-end">
                     <div>
                        <p className="text-base font-black text-gray-900 leading-none">
                          {log.type === 'Penambahan' || log.type === 'Stok Awal' ? '+' : log.type === 'Pengurangan' || log.type === 'Penjualan' ? '-' : ''}{log.amount} Item
                        </p>
                        {log.notes && <p className="text-[11px] text-gray-400 mt-2 italic font-medium">"{log.notes}"</p>}
                     </div>
                     <div className="text-right border-l border-gray-100 pl-4">
                        <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest mb-1">Stok Akhir</p>
                        <p className="text-xl font-black text-[#001D3D] leading-none">{log.resultStock}</p>
                     </div>
                  </div>
               </div>
             ))
          )}
        </div>
        {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-2xl relative">
      {/* Header */}
      {!hideHeader && (
        <header className="flex items-center px-5 py-4 bg-white border-b border-gray-200/50 shrink-0">
          <button onClick={onBack} className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-lg tracking-tight ml-2">{isEdit ? 'Ubah Produk' : 'Buat Produk'}</h1>
        </header>
      )}

      {/* Tabs */}
      <div className="flex px-5 bg-white shrink-0 border-b border-gray-100">
        {['informasi', 'stok'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`flex-1 py-4 text-[10px] font-black border-b-2 transition-all uppercase tracking-[0.2em] relative ${
              activeTab === tab ? 'border-[#001D3D] text-[#001D3D]' : 'border-transparent text-gray-300'
            }`}
          >
            {tab === 'informasi' ? 'Informasi' : 'Stok'}
            {activeTab === tab && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 bg-[#001D3D] rounded-full mb-[-2.5px]" />}
          </button>
        ))}
      </div>

      {/* Main Form */}
      <main className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-8 pb-32">
        {activeTab === 'informasi' && (
          <>
            {/* Image Upload & Preview */}
            <div className="relative group">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileChange}
                className="hidden"
              />
              <div
                onClick={() => !uploadingImage && fileInputRef.current?.click()}
                className="w-full aspect-[4/3] bg-gray-50 rounded-[2.5rem] flex items-center justify-center border-2 border-dashed border-gray-200 group-hover:bg-blue-50/40 group-hover:border-[#001D3D]/30 transition-all cursor-pointer overflow-hidden relative"
              >
                {image ? (
                  <>
                    <img src={image} alt={name || 'Foto Produk'} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 text-[#001D3D] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-lg">
                        <Upload size={14} /> Ganti Foto
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setImage('');
                        setImageMeta(null);
                      }}
                      className="absolute top-3 right-3 w-9 h-9 bg-white/90 hover:bg-red-500 hover:text-white text-gray-700 rounded-full flex items-center justify-center shadow-md transition-colors"
                      title="Hapus Foto"
                    >
                      <X size={16} />
                    </button>
                    {imageMeta && (
                      <span className="absolute bottom-3 left-3 bg-black/70 text-white text-[10px] font-bold px-2.5 py-1 rounded-full backdrop-blur-sm">
                        WebP · {imageMeta.sizeKB} KB {imageMeta.originalSizeKB > imageMeta.sizeKB ? `(dari ${imageMeta.originalSizeKB} KB)` : ''}
                      </span>
                    )}
                  </>
                ) : (
                  <div className="text-center px-4">
                    <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto mb-3">
                      {uploadingImage ? (
                        <div className="w-6 h-6 border-2 border-gray-200 border-t-[#001D3D] rounded-full animate-spin" />
                      ) : (
                        <ImageIcon size={24} className="text-gray-400" />
                      )}
                    </div>
                    <p className="text-xs font-black text-gray-600 uppercase tracking-widest">
                      {uploadingImage ? 'Mengompresi & Mengunggah...' : 'Tambah Foto Produk'}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-1">Otomatis dikompresi ke WebP agar hemat penyimpanan</p>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6">
              <FormField 
                label="Nama Produk" 
                icon={<Package size={18} />} 
                value={name} 
                onChange={setName} 
                placeholder="Ayam Goreng Spesial" 
              />

              {/* Toggle Memiliki Varian Produk */}
              <div className="bg-gray-50 rounded-[2rem] p-6 space-y-4 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center shadow-sm">
                      <Layers size={16} className="text-[#001D3D]" />
                    </div>
                    <div>
                      <span className="font-bold text-sm text-gray-800">Varian Menu & Harga</span>
                      <p className="text-[10px] text-gray-400 font-medium">Misal: Dengan Nasi / Tanpa Nasi</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => {
                    const nextVal = !hasVariants;
                    setHasVariants(nextVal);
                    if (nextVal && variants.length === 0) {
                      handleApplyPreset('nasi');
                    }
                  }}
                    className={`w-12 h-6 rounded-full transition-colors relative ${hasVariants ? 'bg-[#001D3D]' : 'bg-gray-200'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow-sm absolute top-0.5 transition-all ${hasVariants ? 'left-6' : 'left-0.5'}`} />
                  </button>
                </div>

                {hasVariants && (
                  <div className="space-y-4 pt-2 animate-in fade-in duration-300">
                    {/* Preset Buttons */}
                    <div className="flex flex-wrap gap-2 pt-1 pb-1">
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest self-center mr-1">Preset:</span>
                      <button type="button" onClick={() => handleApplyPreset('nasi')} className="px-3 py-1.5 bg-white border border-gray-200 text-[#001D3D] rounded-xl text-xs font-bold hover:bg-blue-50 transition-colors shadow-sm">
                        + Porsi Nasi
                      </button>
                      <button type="button" onClick={() => handleApplyPreset('ukuran')} className="px-3 py-1.5 bg-white border border-gray-200 text-[#001D3D] rounded-xl text-xs font-bold hover:bg-blue-50 transition-colors shadow-sm">
                        + Ukuran
                      </button>
                      <button type="button" onClick={() => handleApplyPreset('suhu')} className="px-3 py-1.5 bg-white border border-gray-200 text-[#001D3D] rounded-xl text-xs font-bold hover:bg-blue-50 transition-colors shadow-sm">
                        + Suhu
                      </button>
                    </div>

                    {/* Variant Cards List */}
                    <div className="space-y-3">
                      {variants.map((v, idx) => (
                        <div key={v.id || idx} className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-sm space-y-3 relative group">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-blue-100 text-[#001D3D] text-[10px] font-black flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <span className="text-xs font-black uppercase text-gray-500 tracking-wider">Varian {idx + 1}</span>
                            </div>
                            <button type="button" onClick={() => handleRemoveVariant(v.id)} className="p-1.5 text-gray-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors">
                              <Trash2 size={16} />
                            </button>
                          </div>

                          {/* Nama Varian */}
                          <div>
                            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-wider mb-1">Nama Varian *</label>
                            <input
                              type="text"
                              value={v.name}
                              onChange={(e) => handleUpdateVariant(v.id, 'name', e.target.value)}
                              placeholder="Misal: Dengan Nasi / Tanpa Nasi"
                              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-sm font-bold text-gray-800 outline-none focus:bg-white focus:border-[#001D3D] transition-all"
                            />
                          </div>

                          {/* Harga Varian */}
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-black uppercase text-gray-400 tracking-wider mb-1">Harga Dine-In *</label>
                              <input
                                type="text"
                                value={formatRupiah(v.priceDineIn || v.price)}
                                onChange={(e) => {
                                  const val = cleanNumber(e.target.value);
                                  handleUpdateVariantMulti(v.id, { price: val, priceDineIn: val });
                                }}
                                placeholder="Rp 0"
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-sm font-bold text-gray-800 outline-none focus:bg-white focus:border-[#001D3D] transition-all text-right"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-black uppercase text-gray-400 tracking-wider mb-1">Harga Takeaway</label>
                              <input
                                type="text"
                                value={formatRupiah(v.priceTakeaway || v.price)}
                                onChange={(e) => handleUpdateVariant(v.id, 'priceTakeaway', cleanNumber(e.target.value))}
                                placeholder="Rp 0"
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-sm font-bold text-gray-800 outline-none focus:bg-white focus:border-[#001D3D] transition-all text-right"
                              />
                            </div>
                          </div>

                          {/* Stok Varian (opsional) */}
                          {trackStock && (
                            <div>
                              <label className="block text-[10px] font-black uppercase text-gray-400 tracking-wider mb-1">Stok Varian</label>
                              <input
                                type="number"
                                value={v.stock}
                                onChange={(e) => handleUpdateVariant(v.id, 'stock', e.target.value)}
                                placeholder="Contoh: 10"
                                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-sm font-bold text-gray-800 outline-none focus:bg-white focus:border-[#001D3D] transition-all"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddVariant()}
                      className="w-full py-3 bg-white border-2 border-dashed border-gray-200 hover:border-[#001D3D] hover:bg-blue-50/50 text-[#001D3D] rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
                    >
                      <Plus size={16} /> Tambah Varian Baru
                    </button>
                  </div>
                )}
              </div>

              {!hasVariants && !showMultiPrice && (
                <FormField 
                  label="Harga Jual Standar" 
                  icon={<DollarSign size={18} />} 
                  value={formatRupiah(price)} 
                  onChange={(v) => setPrice(cleanNumber(v))} 
                  placeholder="Rp 15.000" 
                />
              )}

              {/* Harga Modal (HPP) per Porsi — Hanya untuk Laporan Akuntansi */}
              <div className="bg-amber-50/60 rounded-[2rem] p-5 space-y-2 border border-amber-200/70">
                <FormField 
                  label="Harga Modal / HPP per Porsi (Internal)" 
                  icon={<DollarSign size={18} />} 
                  value={formatRupiah(costPrice)} 
                  onChange={(v) => setCostPrice(cleanNumber(v))} 
                  placeholder="Rp 8.000" 
                />
                <p className="text-[11px] text-amber-800/80 px-2 font-medium">
                  Digunakan untuk menghitung Laba Kotor & Laba Bersih di laporan. Tidak ditampilkan ke pembeli.
                </p>
                {Number(cleanNumber(price)) > 0 && Number(cleanNumber(costPrice)) > 0 && (
                  <p className="text-xs font-black text-emerald-700 px-2">
                    Estimasi Laba per Porsi: Rp {(Number(cleanNumber(price)) - Number(cleanNumber(costPrice))).toLocaleString('id-ID')} (
                    {Math.round(((Number(cleanNumber(price)) - Number(cleanNumber(costPrice))) / Number(cleanNumber(price))) * 100)}%)
                  </p>
                )}
              </div>

              {!hasVariants && (
                <div className="bg-gray-50 rounded-[2rem] p-6 space-y-4 border border-gray-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center shadow-sm">
                         <DollarSign size={16} className="text-[#001D3D]" />
                      </div>
                      <span className="font-bold text-sm text-gray-800">Harga per Tipe Pesanan</span>
                    </div>
                    <button onClick={() => setShowMultiPrice(!showMultiPrice)}
                      className={`w-12 h-6 rounded-full transition-colors relative ${showMultiPrice ? 'bg-[#001D3D]' : 'bg-gray-200'}`}
                    >
                      <div className={`w-5 h-5 bg-white rounded-full shadow-sm absolute top-0.5 transition-all ${showMultiPrice ? 'left-6' : 'left-0.5'}`} />
                    </button>
                  </div>

                  {showMultiPrice && (
                    <div className="grid grid-cols-1 gap-4 pt-2 animate-in fade-in duration-300">
                      {['Dine-In', 'Takeaway'].map(type => {
                        const key = type.toLowerCase().replace('-', '');
                        return (
                          <div key={type} className="bg-white rounded-2xl p-4 flex items-center gap-4 border border-gray-100 shadow-sm">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest w-20">{type}</span>
                            <input 
                              type="text" 
                              value={formatRupiah(prices[key])} 
                              onChange={(e) => setPrices({...prices, [key]: cleanNumber(e.target.value)})}
                              placeholder="Rp 0"
                              className="flex-1 bg-transparent text-sm font-bold outline-none text-right"
                            />
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
              
              <div onClick={() => setView('select-category')} className="bg-white rounded-[2rem] p-6 flex justify-between items-center border border-gray-100 shadow-sm cursor-pointer active:scale-[0.98] transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
                    <Tag size={18} className="text-[#001D3D]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Kategori</p>
                    <p className={`font-bold text-sm ${selectedCategory ? 'text-gray-900' : 'text-gray-300'}`}>
                      {selectedCategory ? selectedCategory.name : 'Pilih Kategori'}
                    </p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-gray-300" />
              </div>

              {/* Extra Details */}
              <div className="pt-4">
                <button onClick={() => setIsDetailOpen(!isDetailOpen)} className="w-full flex items-center justify-between text-left group">
                  <span className="font-black text-xs uppercase tracking-[0.15em] text-gray-400">Detail Tambahan</span>
                  <div className={`p-1 bg-gray-100 rounded-lg transition-transform ${isDetailOpen ? 'rotate-180' : ''}`}>
                    <ChevronRight size={14} className="text-gray-400" />
                  </div>
                </button>
                {isDetailOpen && (
                  <div className="mt-4 animate-in fade-in duration-300">
                    <div className="bg-gray-50 rounded-[2rem] p-6 border border-gray-100">
                       <textarea 
                        rows={4} 
                        value={description} 
                        onChange={(e) => setDescription(e.target.value)} 
                        placeholder="Tulis deskripsi produk di sini..." 
                        className="w-full bg-transparent text-sm font-medium outline-none resize-none leading-relaxed placeholder-gray-300"
                       />
                    </div>
                  </div>
                )}
              </div>

              {isEdit && (
                <div className="pt-8">
                  <button onClick={handleDeleteProduct} className="w-full py-4 rounded-2xl bg-rose-50 text-rose-600 font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all">
                    <Trash2 size={16} /> Hapus Produk
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'stok' && (
          <div className="space-y-8 animate-in fade-in duration-300">
            <div className="bg-gradient-to-br from-[#001D3D] to-[#003566] rounded-[2.5rem] p-8 text-white shadow-xl shadow-blue-900/20 relative overflow-hidden">
               <div className="relative z-10">
                 <div className="flex justify-between items-start mb-8">
                    <div>
                      <p className="text-[10px] font-black text-blue-200 uppercase tracking-[0.2em] mb-1">Stok Tersedia</p>
                      <h3 className="text-5xl font-black tracking-tight">{currentStock}</h3>
                    </div>
                    <button onClick={() => setView('view-history')} className="w-12 h-12 bg-white/10 hover:bg-white/20 rounded-2xl flex items-center justify-center transition-colors">
                      <History size={20} />
                    </button>
                 </div>
                 <div className="flex items-center justify-between bg-white/10 rounded-2xl p-4 backdrop-blur-md">
                    <div className="flex items-center gap-3">
                      <Package size={18} className="text-blue-200" />
                      <span className="text-xs font-bold">Lacak Stok Otomatis</span>
                    </div>
                    <button onClick={() => setTrackStock(!trackStock)} className={`w-10 h-5 rounded-full transition-colors relative ${trackStock ? 'bg-emerald-400' : 'bg-white/20'}`}>
                      <div className={`w-4 h-4 bg-white rounded-full shadow-sm absolute top-0.5 transition-all ${trackStock ? 'left-5.5' : 'left-0.5'}`} />
                    </button>
                 </div>
               </div>
               <div className="absolute top-[-20%] right-[-10%] w-48 h-48 bg-white/5 rounded-full blur-3xl" />
            </div>

            {trackStock && (
              <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
                <div onClick={() => setView('select-adjustment')} className="bg-white rounded-[2rem] p-6 border border-gray-100 shadow-sm flex justify-between items-center cursor-pointer active:scale-[0.98] transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600">
                      <AlertCircle size={20} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Penyesuaian</p>
                      <p className="font-bold text-sm text-gray-900">{stockAdjustmentType}</p>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-gray-300" />
                </div>

                <div className="bg-gray-50 rounded-[2.5rem] p-8 space-y-6">
                  <div className="flex flex-col items-center">
                    <label className="block text-[10px] text-gray-400 mb-4 font-black uppercase tracking-widest px-1">Jumlah Item</label>
                    <div className="flex items-center gap-4 w-full">
                      <input 
                        type="number" 
                        value={stockAdjustmentAmount} 
                        onChange={(e) => setStockAdjustmentAmount(e.target.value)} 
                        placeholder="0" 
                        className="flex-1 bg-white border border-gray-100 rounded-2xl p-5 text-3xl font-black outline-none focus:border-[#001D3D] shadow-sm text-center"
                      />
                      <div className="w-20 h-20 bg-white border border-gray-100 rounded-[2rem] flex flex-col items-center justify-center shrink-0 shadow-sm">
                        <p className="text-[8px] font-black uppercase tracking-tighter text-gray-300 mb-1">Hasil</p>
                        <p className={`text-2xl font-black ${finalStockPreview < currentStock ? 'text-rose-500' : finalStockPreview > currentStock ? 'text-emerald-500' : 'text-gray-400'}`}>{finalStockPreview}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-2 text-xs font-bold text-gray-400 bg-white px-4 py-2 rounded-full border border-gray-100">
                       <span>{currentStock}</span>
                       <span className="text-[#001D3D]">{stockAdjustmentType === 'Penambahan Stok' ? '+' : stockAdjustmentType === 'Pengurangan Stok' ? '-' : '→'}</span>
                       <span>{stockAdjustmentAmount || 0}</span>
                       <span>=</span>
                       <span className="text-[#001D3D]">{finalStockPreview}</span>
                    </div>
                  </div>

                  <FormField 
                    label="Stok Minimum" 
                    icon={<AlertCircle size={18} />} 
                    value={minStock} 
                    onChange={setMinStock} 
                    type="number"
                  />

                  <div>
                    <label className="block text-[10px] text-gray-400 mb-2 font-black uppercase tracking-widest px-1">Catatan</label>
                    <textarea 
                      rows={3} 
                      value={stockNotes} 
                      onChange={(e) => setStockNotes(e.target.value)} 
                      placeholder="Contoh: Stok awal buka cabang" 
                      className="w-full bg-white border border-gray-100 rounded-2xl p-5 text-sm font-bold outline-none resize-none focus:border-[#001D3D] shadow-sm"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Save Button */}
      <div className="absolute bottom-0 w-full p-6 bg-white/80 backdrop-blur-md border-t border-gray-100 z-50">
        <button 
          onClick={handleSaveProduct} 
          disabled={loading} 
          className={`w-full py-5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
            loading ? 'bg-gray-200 text-gray-400' : 'bg-[#001D3D] text-white shadow-blue-900/20 hover:bg-black'
          }`}
        >
          {loading ? 'MENYIMPAN...' : (isEdit ? 'PERBARUI PRODUK' : 'SIMPAN PRODUK')}
        </button>
      </div>
      {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
    </div>
  );
}

function FormField({ label, icon, value, onChange, placeholder, type = "text" }) {
  return (
    <div className="space-y-2">
      <label className="block text-[10px] text-gray-400 font-black uppercase tracking-widest px-1">{label}</label>
      <div className="flex items-center gap-4 bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-sm focus-within:border-[#001D3D] transition-all group">
        <div className="text-gray-300 group-focus-within:text-[#001D3D] transition-colors">{icon}</div>
        <input 
          type={type} 
          value={value} 
          onChange={(e) => onChange(e.target.value)} 
          placeholder={placeholder}
          className="flex-1 bg-transparent text-sm font-bold outline-none placeholder-gray-200"
        />
      </div>
    </div>
  )
}
