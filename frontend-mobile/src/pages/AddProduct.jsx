import { useState, useEffect } from 'react'
import { ChevronLeft, Image as ImageIcon, ChevronRight, Search, Plus, X, BarChart3, History, AlertCircle, Trash2, Tag, DollarSign, Package, Save, CheckCircle2, MoreHorizontal, LayoutTemplate, Layers, Sparkles, ShoppingBag } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'

export default function AddProduct({ onBack, categories, onRefreshCategories, initialData, hideHeader = false }) {
  const isEdit = !!initialData;
  const [activeTab, setActiveTab] = useState('informasi');
  const [loading, setLoading] = useState(false);
  
  // UI States
  const [view, setView] = useState('form'); 
  const [showMultiPrice, setShowMultiPrice] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Form States
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [prices, setPrices] = useState({ takeaway: '', delivery: '', dinein: '' });
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [description, setDescription] = useState('');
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
      setPrices({
        takeaway: initialData.priceTakeaway?.toString() || '',
        delivery: initialData.priceDelivery?.toString() || '',
        dinein: initialData.priceDineIn?.toString() || ''
      });
      setShowMultiPrice(!!(initialData.priceTakeaway || initialData.priceDelivery || initialData.priceDineIn));
      setSelectedCategory(categories.find(c => c.id_category === initialData.id_category) || null);
      setDescription(initialData.description || '');
      setTrackStock(initialData.trackStock || false);
      setCurrentStock(initialData.stock || 0);
      setMinStock(initialData.minStock?.toString() || '0');
      fetchStockHistory(initialData.id_menu);
    }
  }, [initialData, categories]);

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

  const handleSaveProduct = async () => {
    if (!name || (!price && !showMultiPrice)) {
      alert("Nama dan Harga harus diisi!");
      return;
    }
    
    setLoading(true);
    try {
      const getNum = (val) => {
        if (!val) return 0;
        const cleaned = val.toString().replace(/[^0-9]/g, '');
        return cleaned ? parseInt(cleaned) : 0;
      };
      
      const payload = {
        name,
        id_category: selectedCategory?.id_category ? Number(selectedCategory.id_category) : null,
        categoryName: selectedCategory?.name || 'Lainnya',
        price: getNum(price),
        priceTakeaway: showMultiPrice ? getNum(prices.takeaway) : null,
        priceDelivery: showMultiPrice ? getNum(prices.delivery) : null,
        priceDineIn: showMultiPrice ? getNum(prices.dinein) : null,
        trackStock,
        stock: Number(finalStockPreview),
        minStock: Number(minStock) || 0,
        description,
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
        onBack();
      } else {
        const errorData = await res.json().catch(() => ({}));
        alert(`Gagal menyimpan: ${errorData.error || 'Server error'}`);
      }
    } catch (err) {
      alert("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus produk ini?")) return;
    setLoading(true);
    try {
      const res = await fetchWithAuth(`/api/menus/${initialData.id_menu}`, { method: 'DELETE' });
      if (res.ok) onBack();
    } catch (e) { alert("Gagal menghapus produk."); }
    finally { setLoading(false); }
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
      }
    } catch (e) { alert("Gagal membuat kategori"); }
  };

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

  if (view === 'select-category') {
    const filteredCats = categories.filter(c => c.name.toLowerCase().includes(categorySearch.toLowerCase()));
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={() => setView('form')} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Pilih Kategori</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Grouping Synchronization</p>
          </div>
        </header>

        <div className="px-6 py-6 bg-white shrink-0 relative z-10">
          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-5 py-4 gap-3 focus-within:border-[#001D3D] transition-all group">
            <Search className="text-gray-300 group-focus-within:text-[#001D3D] transition-colors" size={18} />
            <input 
              type="text" placeholder="Cari kategori produk.." value={categorySearch}
              onChange={(e) => setCategorySearch(e.target.value)}
              className="flex-1 bg-transparent text-sm font-bold outline-none placeholder-gray-300"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-6 pb-24 space-y-3 relative z-10">
          {filteredCats.length === 0 ? (
            <div className="py-24 text-center opacity-40">
              <Tag size={48} className="mx-auto mb-4 text-gray-200" />
              <p className="text-sm font-black uppercase tracking-widest">Kategori Tidak Ditemukan</p>
            </div>
          ) : (
            filteredCats.map(cat => (
              <button key={cat.id_category} onClick={() => { setSelectedCategory(cat); setView('form'); }}
                className="w-full flex items-center justify-between p-5 bg-white rounded-[2rem] border border-gray-100 hover:border-[#001D3D] hover:shadow-xl transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-[1rem] bg-blue-50 text-[#001D3D] flex items-center justify-center group-hover:bg-[#001D3D] group-hover:text-white transition-all">
                    <Tag size={20} />
                  </div>
                  <span className="font-black text-sm text-gray-900 uppercase tracking-tight">{cat.name}</span>
                </div>
                <div className="w-8 h-8 bg-gray-50 rounded-lg flex items-center justify-center text-gray-300 group-hover:text-[#001D3D] transition-colors">
                   <ChevronRight size={18} />
                </div>
              </button>
            ))
          )}
        </div>

        <div className="absolute bottom-0 w-full p-6 bg-white/80 backdrop-blur-md border-t border-gray-100 z-50">
           <button onClick={() => setView('create-category')} className="w-full bg-[#001D3D] text-white font-black text-xs tracking-widest py-5 rounded-[2rem] shadow-2xl shadow-blue-900/20 uppercase active:scale-[0.98] transition-all flex items-center justify-center gap-3">
             <Plus size={20} /> TAMBAH KATEGORI BARU
           </button>
        </div>
      </div>
    );
  }

  if (view === 'create-category') {
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={() => setView('select-category')} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Buat Kategori</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Grouping Management</p>
          </div>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-10 relative z-10">
           <div className="w-24 h-24 bg-blue-50 rounded-[2.5rem] flex items-center justify-center shadow-xl shadow-blue-900/5 animate-bounce-slow">
              <Tag size={48} className="text-[#001D3D]" />
           </div>
           
           <div className="w-full space-y-6">
              <div className="space-y-2">
                 <label className="block text-[10px] text-gray-300 font-black uppercase tracking-widest px-1 ml-1">Nama Kategori Baru</label>
                 <input 
                   autoFocus 
                   type="text" 
                   value={newCatName} 
                   onChange={(e) => setNewCatName(e.target.value)}
                   placeholder="Contoh: Menu Spesial.." 
                   className="w-full bg-gray-50/50 border border-gray-100 rounded-[2rem] p-6 text-xl font-black outline-none focus:border-[#001D3D] focus:ring-4 focus:ring-[#001D3D]/5 transition-all text-center placeholder:text-gray-200"
                 />
              </div>
              <p className="text-[10px] text-gray-300 text-center font-bold px-8 leading-relaxed">Kategori baru akan langsung sinkron dengan database katalog Anda.</p>
           </div>
        </div>

        <div className="p-6 relative z-10">
           <button onClick={handleSaveCategory} className="w-full bg-[#001D3D] text-white font-black text-xs tracking-widest py-6 rounded-[2rem] shadow-2xl shadow-blue-900/30 uppercase active:scale-[0.98] transition-all flex items-center justify-center gap-3">
             <CheckCircle2 size={20} /> SIMPAN KATEGORI
           </button>
        </div>
      </div>
    );
  }

  if (view === 'select-adjustment') {
    const types = ['Penambahan Stok', 'Pengurangan Stok', 'Hitung Ulang Stok'];
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={() => setView('form')} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Penyesuaian Stok</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Inventory Control</p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-4 relative z-10">
          {types.map(t => (
            <button key={t} onClick={() => { setStockAdjustmentType(t); setView('form'); }}
              className="w-full flex items-center justify-between p-6 bg-white border border-gray-100 rounded-[2.5rem] hover:border-[#001D3D] hover:shadow-xl transition-all group"
            >
              <div className="flex items-center gap-4">
                 <div className="w-12 h-12 bg-gray-50 rounded-[1rem] flex items-center justify-center group-hover:bg-[#001D3D] group-hover:text-white transition-all">
                    <AlertCircle size={20} />
                 </div>
                 <span className="font-black text-sm text-gray-900 uppercase tracking-tight">{t}</span>
              </div>
              <ChevronRight size={18} className="text-gray-300 group-hover:text-[#001D3D]" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'view-history') {
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={() => setView('form')} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Riwayat Stok</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Activity Logs</p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-4 relative z-10 pb-10">
          {stockLogs.length === 0 ? (
            <div className="py-24 text-center opacity-40">
              <History size={48} className="mx-auto mb-4 text-gray-200" />
              <p className="text-sm font-black uppercase tracking-widest">Belum Ada Riwayat</p>
            </div>
          ) : (
             stockLogs.map((log, idx) => (
               <div key={idx} className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-xl transition-all">
                  <div className="flex justify-between items-start mb-4">
                     <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${
                       log.type === 'Penambahan' || log.type === 'Stok Awal' ? 'bg-emerald-50 text-emerald-500 border-emerald-100' : 
                       log.type === 'Pengurangan' || log.type === 'Penjualan' ? 'bg-rose-50 text-rose-500 border-rose-100' :
                       'bg-blue-50 text-blue-500 border-blue-100'
                     }`}>
                       {log.type}
                     </span>
                     <span className="text-[9px] text-gray-300 font-black uppercase tracking-[0.1em]">
                       {new Date(log.createdAt).toLocaleString('id-ID', {day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit'})}
                     </span>
                  </div>
                  <div className="flex justify-between items-end">
                     <div className="flex-1 min-w-0">
                        <p className="text-2xl font-black text-gray-900 tracking-tighter">
                          {log.type === 'Penambahan' || log.type === 'Stok Awal' ? '+' : log.type === 'Pengurangan' || log.type === 'Penjualan' ? '-' : ''}{log.amount}
                          <span className="text-[10px] text-gray-300 ml-2 uppercase tracking-widest">Units</span>
                        </p>
                        {log.notes && <p className="text-[11px] text-gray-400 mt-2 italic font-bold leading-relaxed">"{log.notes}"</p>}
                     </div>
                     <div className="text-right border-l border-gray-50 pl-6 shrink-0">
                        <p className="text-[8px] text-gray-300 uppercase font-black tracking-widest mb-1">Final Balance</p>
                        <p className="text-2xl font-black text-[#001D3D] leading-none tracking-tighter">{log.resultStock}</p>
                     </div>
                  </div>
               </div>
             ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans mx-auto max-w-md relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
      
      {/* Header */}
      {!hideHeader && (
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={onBack} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">{isEdit ? 'Ubah Produk' : 'Buat Produk'}</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Catalog Hub</p>
          </div>
          <div className="w-10 h-10 flex items-center justify-center bg-blue-50 text-[#001D3D] rounded-xl">
             <Package size={18} />
          </div>
        </header>
      )}

      {/* Tabs */}
      <div className="flex px-6 bg-white shrink-0 border-b border-gray-100 relative z-10">
        {['informasi', 'stok'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`flex-1 py-5 text-[10px] font-black border-b-2 transition-all uppercase tracking-[0.3em] relative ${
              activeTab === tab ? 'border-[#001D3D] text-[#001D3D]' : 'border-transparent text-gray-300'
            }`}
          >
            {tab === 'informasi' ? 'Informasi' : 'Persediaan'}
          </button>
        ))}
      </div>

      {/* Main Form */}
      <main className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-8 pb-32 relative z-10">
        {activeTab === 'informasi' && (
          <div className="animate-in fade-in duration-500 space-y-8">
            {/* Image Placeholder */}
            <div className="relative group">
              <div className="w-full aspect-[4/3] bg-gray-50/50 rounded-[2.5rem] flex items-center justify-center border-2 border-dashed border-gray-100 hover:border-[#001D3D] hover:bg-blue-50/30 transition-all cursor-pointer overflow-hidden relative">
                <div className="text-center relative z-10">
                  <div className="w-16 h-16 bg-white rounded-[1.2rem] shadow-xl shadow-blue-900/5 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-500">
                    <ImageIcon size={28} className="text-[#001D3D]" />
                  </div>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Unggah Foto Produk</p>
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>

            <div className="space-y-6">
              <FormField 
                label="Nama Produk SKU" 
                icon={<Package size={18} />} 
                value={name} 
                onChange={setName} 
                placeholder="Contoh: Soto Bening Spesial.." 
              />

              {!showMultiPrice && (
                <FormField 
                  label="Harga Retail Standar" 
                  icon={<DollarSign size={18} />} 
                  value={formatRupiah(price)} 
                  onChange={(v) => setPrice(cleanNumber(v))} 
                  placeholder="Rp 15.000" 
                />
              )}

              <div className="bg-gray-50/50 rounded-[2.5rem] p-8 space-y-5 border border-gray-100 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/50 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2" />
                <div className="flex items-center justify-between relative z-10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#001D3D] text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/20">
                       <DollarSign size={20} />
                    </div>
                    <span className="font-black text-sm text-gray-900 uppercase tracking-tight">Multi-Price System</span>
                  </div>
                  <button onClick={() => setShowMultiPrice(!showMultiPrice)}
                    className={`w-12 h-6 rounded-full transition-all relative ${showMultiPrice ? 'bg-emerald-400' : 'bg-gray-200'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow-lg absolute top-0.5 transition-all ${showMultiPrice ? 'left-6.5' : 'left-0.5'}`} />
                  </button>
                </div>

                {showMultiPrice && (
                  <div className="grid grid-cols-1 gap-4 pt-3 animate-in fade-in slide-in-from-top-2 duration-500 relative z-10">
                    {[
                       {label:'Makan di Tempat', key:'dinein', icon:<LayoutTemplate size={14}/>},
                       {label:'Bawa Pulang', key:'takeaway', icon:<ShoppingBag size={14}/>},
                       {label:'Layanan Antar', key:'delivery', icon:<Sparkles size={14}/>}
                    ].map(type => (
                        <div key={type.key} className="bg-white rounded-2xl p-4 flex items-center gap-4 border border-gray-100 shadow-sm focus-within:border-[#001D3D] transition-all">
                          <div className="text-gray-300">{type.icon}</div>
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest w-24 leading-none">{type.label}</span>
                          <input 
                            type="text" 
                            value={formatRupiah(prices[type.key])} 
                            onChange={(e) => setPrices({...prices, [type.key]: cleanNumber(e.target.value)})}
                            placeholder="Rp 0"
                            className="flex-1 bg-transparent text-sm font-black outline-none text-right placeholder:text-gray-200"
                          />
                        </div>
                    ))}
                  </div>
                )}
              </div>
              
              <div onClick={() => setView('select-category')} className="bg-white rounded-[2.5rem] p-8 flex justify-between items-center border border-gray-100 shadow-sm cursor-pointer hover:shadow-xl hover:border-[#001D3D] transition-all group active:scale-[0.98]">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-blue-50 text-[#001D3D] rounded-[1.2rem] flex items-center justify-center group-hover:bg-[#001D3D] group-hover:text-white transition-all duration-500">
                    <Tag size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Klasifikasi Kategori</p>
                    <p className={`font-black text-lg tracking-tight ${selectedCategory ? 'text-gray-900' : 'text-gray-300'}`}>
                      {selectedCategory ? selectedCategory.name : 'Pilih Kategori..'}
                    </p>
                  </div>
                </div>
                <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-200 group-hover:text-[#001D3D] transition-all">
                   <ChevronRight size={20} strokeWidth={3} />
                </div>
              </div>

              {/* Extra Details */}
              <div className="pt-4">
                <button onClick={() => setIsDetailOpen(!isDetailOpen)} className="w-full flex items-center justify-between text-left group px-2">
                  <div className="flex items-center gap-2">
                     <MoreHorizontal size={14} className="text-gray-300" />
                     <span className="font-black text-[10px] uppercase tracking-[0.2em] text-gray-400">Informasi Tambahan</span>
                  </div>
                  <div className={`p-1 bg-gray-100 rounded-lg transition-transform ${isDetailOpen ? 'rotate-180' : ''}`}>
                    <ChevronRight size={14} className="text-gray-400" />
                  </div>
                </button>
                {isDetailOpen && (
                  <div className="mt-4 animate-in fade-in slide-in-from-top-2 duration-500">
                    <div className="bg-gray-50/50 rounded-[2rem] p-6 border border-gray-100">
                       <textarea 
                        rows={4} 
                        value={description} 
                        onChange={(e) => setDescription(e.target.value)} 
                        placeholder="Masukkan deskripsi produk, komposisi, atau catatan khusus di sini.." 
                        className="w-full bg-transparent text-sm font-bold outline-none resize-none leading-relaxed placeholder:text-gray-200"
                       />
                    </div>
                  </div>
                )}
              </div>

              {isEdit && (
                <div className="pt-10">
                  <button onClick={handleDeleteProduct} className="w-full py-5 rounded-[2rem] bg-rose-50 text-rose-500 font-black text-[10px] uppercase tracking-[0.2em] flex items-center justify-center gap-3 active:scale-[0.98] transition-all border border-rose-100">
                    <Trash2 size={18} /> HAPUS PERMANEN
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'stok' && (
          <div className="space-y-10 animate-in fade-in duration-500">
            <div className="bg-[#001D3D] rounded-[2.5rem] p-10 text-white shadow-2xl shadow-blue-900/30 relative overflow-hidden group">
               <div className="relative z-10">
                 <div className="flex justify-between items-start mb-10">
                    <div>
                      <p className="text-[10px] font-black text-blue-200 uppercase tracking-[0.3em] mb-2 flex items-center gap-2">
                         <Layers size={10} /> Saldo Persediaan
                      </p>
                      <h3 className="text-6xl font-black tracking-tighter leading-none">{currentStock}</h3>
                    </div>
                    <button onClick={() => setView('view-history')} className="w-14 h-14 bg-white/10 hover:bg-white/20 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center transition-all active:scale-90">
                      <History size={24} />
                    </button>
                 </div>
                 <div className="flex items-center justify-between bg-white/10 border border-white/10 rounded-2xl p-5 backdrop-blur-xl">
                    <div className="flex items-center gap-4">
                      <div className={`w-3 h-3 rounded-full ${trackStock ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]' : 'bg-white/30'}`} />
                      <span className="text-[10px] font-black uppercase tracking-widest">Inventory Management</span>
                    </div>
                    <button onClick={() => setTrackStock(!trackStock)} className={`w-12 h-6 rounded-full transition-all relative ${trackStock ? 'bg-emerald-400' : 'bg-white/20'}`}>
                      <div className={`w-5 h-5 bg-white rounded-full shadow-lg absolute top-0.5 transition-all ${trackStock ? 'left-6.5' : 'left-0.5'}`} />
                    </button>
                 </div>
               </div>
               <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2 group-hover:scale-125 transition-transform duration-1000" />
            </div>

            {trackStock && (
              <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-700">
                <div onClick={() => setView('select-adjustment')} className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm flex justify-between items-center cursor-pointer hover:shadow-xl hover:border-[#001D3D] transition-all group active:scale-[0.98]">
                  <div className="flex items-center gap-5">
                    <div className="w-14 h-14 bg-amber-50 text-amber-500 rounded-[1.2rem] flex items-center justify-center group-hover:bg-amber-500 group-hover:text-white transition-all duration-500">
                      <AlertCircle size={24} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Aksi Penyesuaian</p>
                      <p className="font-black text-lg tracking-tight text-gray-900">{stockAdjustmentType}</p>
                    </div>
                  </div>
                  <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-200 group-hover:text-amber-500 transition-all">
                     <ChevronRight size={20} strokeWidth={3} />
                  </div>
                </div>

                <div className="bg-gray-50/50 rounded-[3rem] p-10 space-y-8 border border-gray-100 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-32 h-32 bg-white/50 rounded-full blur-2xl -translate-x-1/2 -translate-y-1/2" />
                  
                  <div className="flex flex-col items-center relative z-10">
                    <label className="text-[10px] text-gray-300 font-black uppercase tracking-[0.2em] mb-6">Volume Perubahan</label>
                    <div className="flex items-center gap-6 w-full">
                      <input 
                        type="number" 
                        value={stockAdjustmentAmount} 
                        onChange={(e) => setStockAdjustmentAmount(e.target.value)} 
                        placeholder="0" 
                        className="flex-1 bg-white border border-gray-100 rounded-[2rem] p-8 text-5xl font-black outline-none focus:border-[#001D3D] shadow-xl shadow-blue-900/5 text-center placeholder:text-gray-100"
                      />
                      <div className="w-24 h-24 bg-[#001D3D] text-white rounded-[2rem] flex flex-col items-center justify-center shrink-0 shadow-2xl shadow-blue-900/30">
                        <p className="text-[8px] font-black uppercase tracking-widest mb-2 opacity-50">Result</p>
                        <p className="text-3xl font-black tracking-tighter leading-none">{finalStockPreview}</p>
                      </div>
                    </div>
                    <div className="mt-8 flex items-center gap-3 text-[10px] font-black text-gray-400 bg-white px-6 py-3 rounded-[1.5rem] border border-gray-100 shadow-sm">
                       <span>{currentStock}</span>
                       <span className="text-[#001D3D] scale-125">{stockAdjustmentType === 'Penambahan Stok' ? '+' : stockAdjustmentType === 'Pengurangan Stok' ? '-' : '→'}</span>
                       <span>{stockAdjustmentAmount || 0}</span>
                       <span className="opacity-50">=</span>
                       <span className="text-[#001D3D] text-xs">{finalStockPreview}</span>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <FormField 
                      label="Ambang Batas Minimum (Alert)" 
                      icon={<AlertCircle size={18} />} 
                      value={minStock} 
                      onChange={setMinStock} 
                      type="number"
                    />

                    <div className="space-y-2">
                      <label className="text-[10px] text-gray-300 font-black uppercase tracking-widest flex items-center gap-2 ml-1">
                         <LayoutTemplate size={14}/> Catatan Penyesuaian
                      </label>
                      <textarea 
                        rows={3} 
                        value={stockNotes} 
                        onChange={(e) => setStockNotes(e.target.value)} 
                        placeholder="Alasan perubahan stok.." 
                        className="w-full bg-white border border-gray-100 rounded-[2rem] p-6 text-sm font-bold outline-none resize-none focus:border-[#001D3D] shadow-xl shadow-blue-900/5 placeholder:text-gray-200"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            <div className="py-8 text-center border-t border-gray-50">
               <p className="text-[10px] text-gray-300 font-black uppercase tracking-[0.4em] flex items-center justify-center gap-2">
                  <Sparkles size={10} />
                  Stock Engine v1.2
               </p>
            </div>
          </div>
        )}
      </main>

      {/* Save Button */}
      <div className="absolute bottom-0 w-full p-6 bg-white/80 backdrop-blur-md border-t border-gray-100 z-50">
        <button 
          onClick={handleSaveProduct} 
          disabled={loading} 
          className={`w-full py-6 rounded-[2rem] font-black text-xs uppercase tracking-[0.3em] shadow-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-3 ${
            loading ? 'bg-gray-100 text-gray-300' : 'bg-[#001D3D] text-white shadow-blue-900/30 hover:bg-black'
          }`}
        >
          {loading ? (
             <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
          ) : <Save size={20} />}
          <span>{loading ? 'SYNCING DATA...' : (isEdit ? 'PERBARUI KATALOG' : 'TAMBAH KE KATALOG')}</span>
        </button>
      </div>
    </div>
  );
}

function FormField({ label, icon, value, onChange, placeholder, type = "text" }) {
  return (
    <div className="space-y-2">
      <label className="block text-[10px] text-gray-300 font-black uppercase tracking-widest px-1 ml-1">{label}</label>
      <div className="flex items-center gap-4 bg-white border border-gray-100 rounded-[1.5rem] px-6 py-4 shadow-sm focus-within:border-[#001D3D] focus-within:ring-4 focus-within:ring-[#001D3D]/5 transition-all group">
        <div className="text-gray-300 group-focus-within:text-[#001D3D] transition-colors shrink-0">{icon}</div>
        <input 
          type={type} 
          value={value} 
          onChange={(e) => onChange(e.target.value)} 
          placeholder={placeholder}
          className="flex-1 bg-transparent text-sm font-black outline-none placeholder:text-gray-200"
        />
      </div>
    </div>
  )
}
