import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Plus, Search, Pencil, Trash2, Package, Tag, ArrowLeft, X, LayoutGrid, Layers, ShoppingBag, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'

export default function ProductManagement({ onBack, onEditProduct, onAddProduct, hideHeader = false }) {
  const [activeSection, setActiveSection] = useState(null) // null = main menu, 'products', 'categories'
  const [menus, setMenus] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  
  // Category Modal State
  const [isCatModalOpen, setIsCatModalOpen] = useState(false)
  const [newCatName, setNewCatName] = useState('')

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [menuRes, catRes] = await Promise.all([
        fetchWithAuth('/api/menus'),
        fetchWithAuth('/api/categories')
      ])
      if (menuRes.ok) setMenus(await menuRes.json())
      if (catRes.ok) setCategories(await catRes.json())
    } catch (e) {
      console.error('Failed to fetch data', e)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteMenu = async (id) => {
    if (!window.confirm('Yakin ingin menghapus produk ini?')) return
    try {
      await fetchWithAuth(`/api/menus/${id}`, { method: 'DELETE' })
      fetchData()
    } catch (e) {
      alert('Gagal menghapus produk')
    }
  }

  const handleAddCategory = async () => {
    if (!newCatName) return
    try {
      const res = await fetchWithAuth('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName })
      })
      if (res.ok) {
        setNewCatName('')
        setIsCatModalOpen(false)
        fetchData()
      }
    } catch (e) {
      alert('Gagal menambah kategori')
    }
  }

  const handleDeleteCategory = async (id) => {
    if (!window.confirm('Hapus kategori ini? Produk di dalamnya akan kehilangan kategori.')) return
    try {
      await fetchWithAuth(`/api/categories/${id}`, { method: 'DELETE' })
      fetchData()
    } catch (e) {
      alert('Gagal menghapus kategori')
    }
  }

  // ─── Products List View ───
  if (activeSection === 'products') {
    const filteredMenus = menus.filter(m =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={() => setActiveSection(null)} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ArrowLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Katalog Produk</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Inventory Records</p>
          </div>
          <button
            onClick={onAddProduct}
            className="w-10 h-10 flex items-center justify-center bg-[#001D3D] text-white rounded-xl shadow-lg shadow-blue-900/20 active:scale-95 transition-all"
          >
            <Plus size={20} />
          </button>
        </header>

        {/* Search */}
        <div className="px-6 py-6 bg-white shrink-0 relative z-10">
          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-5 py-4 gap-3 focus-within:border-[#001D3D] focus-within:ring-4 focus-within:ring-[#001D3D]/5 transition-all group">
            <Search size={18} className="text-gray-300 group-focus-within:text-[#001D3D]" />
            <input
              type="text"
              placeholder="Cari dalam katalog.."
              className="flex-1 bg-transparent text-sm font-bold outline-none placeholder-gray-300"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-6 pb-24 space-y-4 relative z-10">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 opacity-50">
               <div className="w-12 h-12 border-4 border-gray-100 border-t-[#001D3D] rounded-full animate-spin mb-6" />
               <p className="text-[10px] font-black uppercase tracking-widest text-[#001D3D]">Indexing Catalog...</p>
            </div>
          ) : filteredMenus.length === 0 ? (
            <div className="py-24 text-center">
              <div className="w-24 h-24 bg-gray-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6">
                 <ShoppingBag size={42} className="text-gray-200"/>
              </div>
              <h3 className="font-black text-gray-400 text-sm uppercase tracking-widest">{searchQuery ? 'Tidak Ditemukan' : 'Katalog Kosong'}</h3>
              <p className="text-[10px] text-gray-300 font-bold mt-1">{searchQuery ? 'Gunakan kata kunci lain' : 'Mulai tambahkan produk pertama'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
              {filteredMenus.map(menu => (
                <div key={menu.id_menu} className="bg-white rounded-[2rem] border border-gray-100 p-6 flex items-center gap-5 shadow-sm hover:shadow-2xl hover:border-[#001D3D] transition-all group relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 rounded-full blur-xl -translate-y-1/2 translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
                  
                  <div className="w-16 h-16 bg-gray-50 rounded-[1.2rem] flex items-center justify-center shrink-0 border border-gray-100 overflow-hidden group-hover:scale-105 transition-transform">
                    {menu.image ? (
                       <img src={menu.image} alt={menu.name} className="w-full h-full object-cover" />
                    ) : (
                       <Package size={28} className="text-gray-300" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 relative z-10">
                    <h4 className="font-black text-base text-gray-900 tracking-tight leading-tight mb-1 truncate">{menu.name}</h4>
                    <div className="flex items-center gap-2">
                      <span className="text-[8px] font-black text-blue-500 uppercase tracking-[0.2em] bg-blue-50 px-2 py-1 rounded-md">
                        {menu.categoryName || 'UMUM'}
                      </span>
                      {menu.trackStock && (
                        <div className={`flex items-center gap-1 text-[8px] font-black px-2 py-1 rounded-md uppercase tracking-[0.2em] ${
                          menu.stock <= 0 ? 'bg-rose-50 text-rose-600' :
                          menu.stock <= 5 ? 'bg-amber-50 text-amber-600' :
                          'bg-emerald-50 text-emerald-600'
                        }`}>
                          {menu.stock <= 0 ? <AlertCircle size={8}/> : <Layers size={8}/>}
                          STOK: {menu.stock}
                        </div>
                      )}
                    </div>
                    <p className="text-lg font-black text-[#001D3D] mt-3 tracking-tighter">Rp{menu.price.toLocaleString('id-ID')}</p>
                  </div>

                  <div className="flex flex-col gap-2 shrink-0 relative z-10">
                    <button onClick={() => onEditProduct(menu)} className="w-10 h-10 flex items-center justify-center bg-gray-50 text-gray-400 hover:bg-blue-50 hover:text-[#001D3D] rounded-xl transition-all active:scale-90">
                      <Pencil size={18} />
                    </button>
                    <button onClick={() => handleDeleteMenu(menu.id_menu)} className="w-10 h-10 flex items-center justify-center bg-gray-50 text-gray-400 hover:bg-rose-50 hover:text-rose-500 rounded-xl transition-all active:scale-90">
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // ─── Categories View ───
  if (activeSection === 'categories') {
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={() => setActiveSection(null)} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ArrowLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Kategori Menu</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Grouping Management</p>
          </div>
          <button
            onClick={() => setIsCatModalOpen(true)}
            className="w-10 h-10 flex items-center justify-center bg-[#001D3D] text-white rounded-xl shadow-lg shadow-blue-900/20 active:scale-95 transition-all"
          >
            <Plus size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar px-6 pb-24 space-y-4 pt-6 relative z-10">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 opacity-50">
               <div className="w-12 h-12 border-4 border-gray-100 border-t-[#001D3D] rounded-full animate-spin mb-6" />
               <p className="text-[10px] font-black uppercase tracking-widest text-[#001D3D]">Organizing Groups...</p>
            </div>
          ) : categories.length === 0 ? (
            <div className="py-24 text-center">
              <div className="w-24 h-24 bg-gray-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6">
                 <Tag size={42} className="text-gray-200"/>
              </div>
              <h3 className="font-black text-gray-400 text-sm uppercase tracking-widest">Belum Ada Kategori</h3>
              <p className="text-[10px] text-gray-300 font-bold mt-1">Buat kategori untuk mempermudah navigasi</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
              {categories.map(cat => {
                const menuCount = menus.filter(m => m.id_category === cat.id_category).length
                return (
                  <div key={cat.id_category} className="bg-white rounded-[2rem] border border-gray-100 p-6 flex items-center gap-5 shadow-sm group hover:border-[#001D3D] transition-all relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 rounded-full blur-xl translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
                    
                    <div className="w-14 h-14 bg-blue-50 text-[#001D3D] rounded-[1.2rem] flex items-center justify-center shrink-0 group-hover:bg-[#001D3D] group-hover:text-white transition-all duration-500">
                      <Tag size={24} />
                    </div>
                    <div className="flex-1 relative z-10">
                      <h4 className="font-black text-sm text-gray-900 uppercase tracking-widest mb-1">{cat.name}</h4>
                      <div className="flex items-center gap-2">
                         <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                         <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">{menuCount} SKU Linked</span>
                      </div>
                    </div>
                    <button onClick={() => handleDeleteCategory(cat.id_category)} className="w-10 h-10 flex items-center justify-center bg-gray-50 text-gray-300 hover:bg-rose-50 hover:text-rose-500 rounded-xl transition-all active:scale-90 relative z-10">
                      <Trash2 size={18} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Custom Category Modal */}
        {isCatModalOpen && (
          <div className="fixed inset-0 bg-[#001D3D]/40 backdrop-blur-sm z-[300] flex items-end justify-center" onClick={() => setIsCatModalOpen(false)}>
             <div className="bg-white rounded-t-[3rem] w-full max-w-md p-8 pb-10 space-y-8 animate-in slide-in-from-bottom duration-500 shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center">
                   <div className="space-y-1">
                      <h3 className="font-black text-2xl tracking-tighter text-[#001D3D]">Kategori Baru</h3>
                      <p className="text-[9px] font-black text-gray-300 uppercase tracking-[0.2em]">Group Synchronization</p>
                   </div>
                   <button onClick={() => setIsCatModalOpen(false)} className="w-12 h-12 bg-gray-100 flex items-center justify-center rounded-2xl text-gray-400 hover:text-gray-600 transition-all active:scale-90"><X size={24} /></button>
                </div>

                <div className="space-y-6">
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-300 uppercase tracking-widest flex items-center gap-2 ml-1">
                         <Tag size={14}/> Nama Kategori
                      </label>
                      <input 
                        autoFocus
                        type="text" 
                        value={newCatName} 
                        onChange={e => setNewCatName(e.target.value)}
                        placeholder="Contoh: Paket Hemat Spesial.."
                        className="w-full bg-gray-50/50 border border-gray-100 rounded-[1.5rem] px-5 py-4 text-sm font-bold outline-none focus:border-[#001D3D] focus:ring-4 focus:ring-[#001D3D]/5 transition-all placeholder:text-gray-300"
                      />
                   </div>
                   
                   <button
                     onClick={handleAddCategory}
                     className="w-full py-6 bg-[#001D3D] text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] shadow-2xl shadow-blue-900/30 active:scale-[0.97] transition-all flex items-center justify-center gap-3"
                   >
                     <CheckCircle2 size={20} />
                     <span>TAMBAHKAN KATEGORI</span>
                   </button>
                </div>
             </div>
          </div>
        )}
      </div>
    )
  }

  // ─── Main Menu View ───
  return (
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

      {!hideHeader && (
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={onBack} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5} />
          </button>
          <div className="flex flex-col flex-1">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Manajemen Produk</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Catalog Hub</p>
          </div>
          <div className="w-10 h-10 flex items-center justify-center bg-blue-50 text-[#001D3D] rounded-xl">
             <LayoutGrid size={18} />
          </div>
        </header>
      )}

      <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-6 relative z-10 pb-20">
        <MenuCard
          label="Katalog Produk"
          info={`${menus.length} SKU Aktif`}
          icon={<Package size={28} />}
          onClick={() => setActiveSection('products')}
          color="bg-[#001D3D]"
        />
        <MenuCard
          label="Pengaturan Kategori"
          info={`${categories.length} Kelompok Menu`}
          icon={<Tag size={28} />}
          onClick={() => setActiveSection('categories')}
          color="bg-blue-500"
        />
        
        <div className="mt-12 py-8 text-center border-t border-gray-50">
           <p className="text-[10px] text-gray-300 font-black uppercase tracking-[0.4em] flex items-center justify-center gap-2">
              <Sparkles size={10} />
              Katalog Digital v1.2
           </p>
        </div>
      </div>
    </div>
  )
}

function MenuCard({ label, info, icon, onClick, color }) {
  return (
    <button
      onClick={onClick}
      className="w-full bg-white rounded-[2.5rem] border border-gray-100 p-8 text-left shadow-sm hover:shadow-2xl hover:border-blue-100 transition-all group flex items-center justify-between relative overflow-hidden"
    >
      <div className="absolute top-0 right-0 w-24 h-24 bg-gray-50 rounded-full blur-xl translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
      
      <div className="flex items-center gap-6 relative z-10">
        <div className={`w-16 h-16 ${color} rounded-[1.5rem] flex items-center justify-center text-white shadow-lg shadow-blue-900/10 group-hover:scale-110 transition-transform duration-500`}>
          {icon}
        </div>
        <div>
          <h3 className="font-black text-xl text-gray-900 tracking-tight leading-none mb-1.5">{label}</h3>
          <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest leading-none">{info}</p>
        </div>
      </div>
      <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-200 group-hover:bg-[#001D3D] group-hover:text-white transition-all relative z-10">
         <ChevronRight size={20} strokeWidth={3} />
      </div>
    </button>
  )
}
