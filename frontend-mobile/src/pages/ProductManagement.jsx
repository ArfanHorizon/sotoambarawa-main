import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Plus, Search, Pencil, Trash2, Package, Tag, ArrowLeft, X } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'
import UIModal from '../components/UIModal'

export default function ProductManagement({ onBack, onEditProduct, onAddProduct, hideHeader = false }) {
  const [activeSection, setActiveSection] = useState(null) // null = main menu, 'products', 'categories'
  const [menus, setMenus] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  
  // Category Modal State
  const [isCatModalOpen, setIsCatModalOpen] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [modalConfig, setModalConfig] = useState(null)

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

  const handleDeleteMenu = (id, menuName) => {
    setModalConfig({
      type: 'confirm',
      title: 'Hapus Produk',
      message: `Apakah Anda yakin ingin menghapus produk "${menuName}"?`,
      confirmText: 'Hapus',
      cancelText: 'Batal',
      onConfirm: async () => {
        setModalConfig(null)
        try {
          const res = await fetchWithAuth(`/api/menus/${id}`, { method: 'DELETE' })
          if (res.ok) {
            fetchData()
          } else {
            setModalConfig({
              type: 'danger',
              title: 'Gagal Hapus',
              message: 'Tidak dapat menghapus produk dari database.',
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

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return
    try {
      const res = await fetchWithAuth('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName.trim() })
      })
      if (res.ok) {
        setNewCatName('')
        setIsCatModalOpen(false)
        fetchData()
      } else {
        setModalConfig({
          type: 'danger',
          title: 'Gagal Tambah Kategori',
          message: 'Tidak dapat menambahkan kategori baru.',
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

  const handleDeleteCategory = (id, catName) => {
    setModalConfig({
      type: 'confirm',
      title: 'Hapus Kategori',
      message: `Hapus kategori "${catName}"? Produk di dalamnya akan kehilangan kategori.`,
      confirmText: 'Hapus',
      cancelText: 'Batal',
      onConfirm: async () => {
        setModalConfig(null)
        try {
          const res = await fetchWithAuth(`/api/categories/${id}`, { method: 'DELETE' })
          if (res.ok) {
            fetchData()
          } else {
            setModalConfig({
              type: 'danger',
              title: 'Gagal Hapus Kategori',
              message: 'Tidak dapat menghapus kategori ini.',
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

  // ─── Products List View ───
  if (activeSection === 'products') {
    const filteredMenus = menus.filter(m =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans">
        <header className="flex items-center gap-3 px-5 py-4 bg-white border-b border-gray-100 shrink-0">
          <button onClick={() => setActiveSection(null)} className="p-2 hover:bg-gray-100 rounded-full transition-colors -ml-2">
            <ArrowLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-lg tracking-tight flex-1">Daftar Produk</h1>
          <button
            onClick={onAddProduct}
            className="bg-[#001D3D] text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 active:scale-95 transition-all shadow-lg shadow-blue-900/10"
          >
            <Plus size={14} /> Tambah
          </button>
        </header>

        {/* Search */}
        <div className="px-5 py-4 bg-white shrink-0">
          <div className="flex items-center bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3.5 gap-3 group focus-within:bg-white focus-within:border-[#001D3D] transition-all">
            <Search size={18} className="text-gray-300 group-focus-within:text-[#001D3D]" />
            <input
              type="text"
              placeholder="Cari produk Anda..."
              className="flex-1 bg-transparent text-sm font-bold outline-none placeholder-gray-300"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-10 space-y-4">
          {loading ? (
            <div className="text-center py-20 animate-pulse">
               <Package size={48} className="mx-auto text-gray-100 mb-4" />
               <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.2em]">Memuat Data...</p>
            </div>
          ) : filteredMenus.length === 0 ? (
            <div className="text-center py-20 opacity-40">
               <Search size={48} className="mx-auto text-gray-200 mb-4" />
               <p className="text-sm font-black uppercase tracking-widest">Tidak ada produk</p>
            </div>
          ) : (
            filteredMenus.map(menu => {
              let vars = menu.variants;
              if (typeof vars === 'string') {
                try { vars = JSON.parse(vars); } catch { vars = []; }
              }
              const hasVars = Boolean(menu.hasVariants || (Array.isArray(vars) && vars.length > 0)) && Array.isArray(vars) && vars.length > 0;

              return (
                <div key={menu.id_menu} className="bg-white rounded-[2rem] border border-gray-100 p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
                  <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center shrink-0 border border-gray-100 overflow-hidden">
                    <Package size={24} className="text-gray-300" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-black text-sm text-gray-900 truncate">{menu.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] font-black text-blue-500 uppercase tracking-wider bg-blue-50 px-2 py-0.5 rounded-full">
                        {menu.categoryName || 'UMUM'}
                      </span>
                      {hasVars ? (
                        <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          {vars.length} VARIAN
                        </span>
                      ) : (
                        menu.trackStock && (
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            menu.stock <= 0 ? 'bg-rose-50 text-rose-600' :
                            menu.stock <= 5 ? 'bg-amber-50 text-amber-600' :
                            'bg-emerald-50 text-emerald-600'
                          }`}>
                            STOK: {menu.stock}
                          </span>
                        )
                      )}
                    </div>
                    <p className="text-base font-black text-[#001D3D] mt-2">Rp{menu.price.toLocaleString('id-ID')}</p>
                  </div>

                <div className="flex flex-col gap-1.5 shrink-0">
                  <button onClick={() => onEditProduct(menu)} className="p-3 bg-gray-50 text-gray-400 hover:text-[#001D3D] hover:bg-blue-50 rounded-xl transition-all">
                    <Pencil size={18} />
                  </button>
                  <button onClick={() => handleDeleteMenu(menu.id_menu, menu.name)} className="p-3 bg-gray-50 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            );
          })
          )}
        </div>
        {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
      </div>
    )
  }

  // ─── Categories View ───
  if (activeSection === 'categories') {
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans">
        <header className="flex items-center gap-3 px-5 py-4 bg-white border-b border-gray-100 shrink-0">
          <button onClick={() => setActiveSection(null)} className="p-2 hover:bg-gray-100 rounded-full transition-colors -ml-2">
            <ArrowLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-lg tracking-tight flex-1">Kategori Menu</h1>
          <button
            onClick={() => setIsCatModalOpen(true)}
            className="bg-[#001D3D] text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 active:scale-95 transition-all shadow-lg shadow-blue-900/10"
          >
            <Plus size={14} /> Tambah
          </button>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-10 space-y-3 pt-4">
          {loading ? (
            <div className="text-center py-20 animate-pulse">
               <Tag size={48} className="mx-auto text-gray-100 mb-4" />
               <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.2em]">Memuat Kategori...</p>
            </div>
          ) : categories.length === 0 ? (
            <div className="text-center py-20 opacity-40">
               <Tag size={48} className="mx-auto text-gray-200 mb-4" />
               <p className="text-sm font-black uppercase tracking-widest">Belum ada kategori</p>
            </div>
          ) : (
            categories.map(cat => {
              const menuCount = menus.filter(m => m.id_category === cat.id_category).length
              return (
                <div key={cat.id_category} className="bg-white rounded-2xl border border-gray-100 p-5 flex items-center gap-4 shadow-sm group hover:border-[#001D3D] transition-all">
                  <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center shrink-0 group-hover:bg-[#001D3D] transition-colors">
                    <Tag size={20} className="text-[#001D3D] group-hover:text-white transition-colors" />
                  </div>
                  <div className="flex-1">
                    <p className="font-black text-sm text-gray-900 uppercase tracking-tight">{cat.name}</p>
                    <p className="text-[11px] font-bold text-gray-400 mt-0.5">{menuCount} Produk Terdaftar</p>
                  </div>
                  <button onClick={() => handleDeleteCategory(cat.id_category, cat.name)} className="p-3 text-gray-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all">
                    <Trash2 size={18} />
                  </button>
                </div>
              )
            })
          )}
        </div>

        {/* Custom Category Modal */}
        {isCatModalOpen && (
          <div className="fixed inset-0 bg-black/60 z-[300] flex items-center justify-center p-4 sm:p-6 backdrop-blur-sm animate-in fade-in duration-200">
             <div className="bg-white rounded-3xl sm:rounded-[2.5rem] w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
                <div className="p-6 sm:p-8">
                   <div className="w-14 h-14 sm:w-16 sm:h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-5">
                      <Tag size={28} className="text-[#001D3D]" />
                   </div>
                   <h3 className="font-black text-lg sm:text-xl text-gray-900 mb-1.5 tracking-tight">Kategori Baru</h3>
                   <p className="text-xs text-gray-400 font-medium mb-6 leading-relaxed">Berikan nama kategori untuk memudahkan pengelompokan menu Anda.</p>
                   
                   <div className="space-y-5">
                      <div>
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2 px-1">Nama Kategori</label>
                        <input 
                          autoFocus
                          type="text" 
                          value={newCatName} 
                          onChange={e => setNewCatName(e.target.value)}
                          placeholder="Contoh: Paket Hemat"
                          className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-3.5 sm:p-4 text-sm font-bold outline-none focus:bg-white focus:border-[#001D3D] transition-all"
                        />
                      </div>
                      
                      <div className="flex gap-3 pt-2">
                        <button onClick={() => setIsCatModalOpen(false)} className="flex-1 py-3.5 sm:py-4 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-gray-600 transition-colors">
                          BATAL
                        </button>
                        <button onClick={handleAddCategory} className="flex-[2] py-3.5 sm:py-4 bg-[#001D3D] text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-900/10 active:scale-95 transition-all">
                          SIMPAN
                        </button>
                      </div>
                   </div>
                </div>
             </div>
          </div>
        )}
        {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
      </div>
    )
  }

  // ─── Main Menu View ───
  return (
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans">
      {!hideHeader && (
        <header className="flex items-center gap-3 px-5 py-4 bg-white border-b border-gray-200/50 shrink-0">
          <button onClick={onBack} className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>
          <h1 className="font-black text-lg tracking-tight ml-2">Manajemen Menu</h1>
        </header>
      )}

      <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 space-y-4 max-w-2xl mx-auto w-full">
        <MenuCard
          label="Daftar Produk"
          info={`${menus.length} Produk`}
          icon={<Package size={24} />}
          onClick={() => setActiveSection('products')}
          color="bg-[#001D3D]"
        />
        <MenuCard
          label="Kategori"
          info={`${categories.length} Kelompok`}
          icon={<Tag size={24} />}
          onClick={() => setActiveSection('categories')}
          color="bg-blue-500"
        />
        
        <div className="mt-8 sm:mt-12 text-center opacity-30">
           <p className="text-[10px] font-black uppercase tracking-[0.3em]">Pengaturan Katalog</p>
        </div>
      </div>
      {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
    </div>
  )
}

function MenuCard({ label, info, icon, onClick, color }) {
  return (
    <button
      onClick={onClick}
      className="w-full bg-white rounded-2xl sm:rounded-[2.5rem] border border-gray-100 p-5 sm:p-8 text-left shadow-sm hover:shadow-xl hover:border-blue-100 transition-all group flex items-center justify-between"
    >
      <div className="flex items-center gap-4 sm:gap-6">
        <div className={`w-12 h-12 sm:w-16 sm:h-16 ${color} rounded-xl sm:rounded-[1.5rem] flex items-center justify-center text-white shadow-lg shadow-blue-900/10 group-hover:scale-105 transition-transform`}>
          {icon}
        </div>
        <div>
          <h3 className="font-black text-base sm:text-lg text-gray-900 tracking-tight">{label}</h3>
          <p className="text-[10px] sm:text-[11px] font-black text-gray-300 uppercase tracking-widest mt-0.5 sm:mt-1">{info}</p>
        </div>
      </div>
      <ChevronRight size={20} className="text-gray-200 group-hover:text-gray-400 transition-colors" />
    </button>
  )
}
