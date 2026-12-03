import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Search, LayoutGrid, List, X, Pencil, ChevronDown, ArrowUpDown, Tag, Package, Plus, RefreshCw } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'

const SORT_OPTIONS = [
  { id: 'default',    label: 'Urutan Terbaru' },
  { id: 'name_asc',  label: 'Nama A–Z' },
  { id: 'name_desc', label: 'Nama Z–A' },
  { id: 'price_asc', label: 'Harga Terendah' },
  { id: 'price_desc',label: 'Harga Tertinggi' },
  { id: 'stock_asc', label: 'Stok Terendah' },
  { id: 'stock_desc',label: 'Stok Terbanyak' },
]

export const getMenuVariants = (menu) => {
  if (!menu) return [];
  let v = menu.variants;
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v);
    } catch {
      v = [];
    }
  }
  return Array.isArray(v) ? v : [];
};

export default function KatalogList({ menus, categories, loading, onAddProductClick, onEditProductClick, onAddToCart, onRefresh }) {
  const [viewMode, setViewMode]                 = useState('grid')
  const [isSearchOpen, setIsSearchOpen]         = useState(false)
  const [searchQuery, setSearchQuery]           = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState(null)
  const [sortBy, setSortBy]                     = useState('name_asc')
  const [isSortOpen, setIsSortOpen]             = useState(false)
  const [localCategories, setLocalCategories]   = useState(categories)
  const [selectedVariantMenu, setSelectedVariantMenu] = useState(null)
  const [variantOrderType, setVariantOrderType] = useState('takeaway')

  // Pull-to-refresh state
  const [pullDistance, setPullDistance]         = useState(0)
  const [isRefreshing, setIsRefreshing]         = useState(false)
  const scrollRef                               = useRef(null)
  const touchStartY                             = useRef(null)
  const PULL_THRESHOLD                          = 60

  const handleTouchStart = (e) => {
    if (isRefreshing || !onRefresh) return
    const scrollTop = scrollRef.current ? scrollRef.current.scrollTop : 0
    if (scrollTop <= 0) {
      touchStartY.current = e.touches[0].clientY
    } else {
      touchStartY.current = null
    }
  }

  const handleTouchMove = (e) => {
    if (touchStartY.current === null || isRefreshing || !onRefresh) return
    const scrollTop = scrollRef.current ? scrollRef.current.scrollTop : 0
    if (scrollTop > 0) {
      touchStartY.current = null
      setPullDistance(0)
      return
    }
    const delta = e.touches[0].clientY - touchStartY.current
    if (delta > 0) {
      // Smooth resistance curve up to 90px
      const damped = Math.min(90, delta * 0.45)
      setPullDistance(damped)
    } else {
      setPullDistance(0)
    }
  }

  const handleTouchEnd = async () => {
    if (touchStartY.current === null || isRefreshing || !onRefresh) return
    touchStartY.current = null
    if (pullDistance >= PULL_THRESHOLD) {
      setIsRefreshing(true)
      setPullDistance(52)
      try {
        await onRefresh()
      } finally {
        setTimeout(() => {
          setIsRefreshing(false)
          setPullDistance(0)
        }, 300)
      }
    } else {
      setPullDistance(0)
    }
  }

  const dragItem = useRef(null)
  const dragOverItem = useRef(null)

  useEffect(() => {
    setLocalCategories(categories)
  }, [categories])

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-white items-center justify-center py-20">
        <div className="w-12 h-12 border-4 border-gray-100 border-t-[#001D3D] rounded-full animate-spin mb-4" />
        <span className="text-[10px] text-gray-300 font-black uppercase tracking-[0.3em]">Menyiapkan Katalog...</span>
      </div>
    )
  }

  // ── Filter
  const filtered = menus.filter(m => {
    const matchesSearch   = m.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = selectedCategoryId ? m.id_category === selectedCategoryId : true
    return matchesSearch && matchesCategory
  })

  // ── Sort
  const sorted = [...filtered].sort((a, b) => {
    const priceA = Number(a.priceDineIn || a.price || 0)
    const priceB = Number(b.priceDineIn || b.price || 0)
    const stockA = Number(a.stock ?? 999)
    const stockB = Number(b.stock ?? 999)
    const idA    = Number(a.id_menu || 0)
    const idB    = Number(b.id_menu || 0)

    switch (sortBy) {
      case 'name_asc':   return a.name.localeCompare(b.name)
      case 'name_desc':  return b.name.localeCompare(a.name)
      case 'price_asc':  return priceA - priceB
      case 'price_desc': return priceB - priceA
      case 'stock_asc':  return stockA - stockB
      case 'stock_desc': return stockB - stockA
      default:           return idB - idA 
    }
  })

  const activeSortLabel = SORT_OPTIONS.find(o => o.id === sortBy)?.label || 'Terbaru'

  // ── Drag & Drop Category handlers
  const handleDragStart = (e, index) => {
    dragItem.current = index
    e.dataTransfer.effectAllowed = "move"
    e.target.style.opacity = "0.5"
  }

  const handleDragEnter = (e, index) => {
    dragOverItem.current = index
  }

  const handleDragEnd = async (e) => {
    e.target.style.opacity = "1"
    if (dragItem.current === null || dragOverItem.current === null) return
    if (dragItem.current === dragOverItem.current) return

    const newList = [...localCategories]
    const item = newList.splice(dragItem.current, 1)[0]
    newList.splice(dragOverItem.current, 0, item)

    setLocalCategories(newList)
    dragItem.current = null
    dragOverItem.current = null

    try {
      const reorders = newList.map((cat, idx) => ({
        id_category: cat.id_category,
        order: idx + 1
      }))
      await fetchWithAuth('/api/categories/reorder', {
        method: 'PUT',
        body: JSON.stringify({ reorders })
      })
    } catch (err) {
      console.error('Failed to save category order', err)
    }
  }

  return (
    <div className="flex flex-col h-full bg-transparent select-none relative">
      {/* Top Bar */}
      <div className="shrink-0 bg-transparent z-20">
        <div className="px-5 pt-5 flex items-center justify-between gap-4">
           {!isSearchOpen ? (
             <>
               <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#001D3D] rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-900/10">
                    <LayoutGrid size={20} />
                  </div>
                  <div>
                    <h2 className="font-black text-lg tracking-tight leading-none mb-1">Menu Katalog</h2>
                    <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest">{sorted.length} Produk Tersedia</p>
                  </div>
               </div>
               <div className="flex items-center gap-2">
                  <button onClick={() => setIsSearchOpen(true)} className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-[#001D3D] transition-colors">
                    <Search size={18} />
                  </button>
                  <button onClick={() => setViewMode(v => v === 'list' ? 'grid' : 'list')} className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-[#001D3D] transition-colors">
                    {viewMode === 'list' ? <LayoutGrid size={18} /> : <List size={18} />}
                  </button>
               </div>
             </>
           ) : (
             <div className="flex-1 flex items-center bg-gray-50 border border-gray-100 rounded-2xl px-4 py-2 animate-in slide-in-from-top-2 duration-300">
                <Search size={18} className="text-gray-300 mr-3" />
                <input 
                  autoFocus
                  type="text" 
                  placeholder="Cari menu soto..." 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="flex-1 bg-transparent text-sm font-bold outline-none py-1.5 placeholder-gray-300"
                />
                <button onClick={() => { setIsSearchOpen(false); setSearchQuery('') }} className="p-1.5 text-gray-300 hover:text-gray-600 transition-colors">
                  <X size={18} />
                </button>
             </div>
           )}
        </div>

        {/* Categories Carousel */}
        <div className="flex flex-nowrap gap-2 sm:gap-3 px-4 sm:px-5 py-3 sm:py-4 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSelectedCategoryId(null)}
            className={`shrink-0 px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
              selectedCategoryId === null 
                ? 'bg-[#001D3D] text-white shadow-xl shadow-blue-900/20' 
                : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
            }`}
          >
            Semua
          </button>
          {localCategories.map((cat, index) => (
            <button
              key={cat.id_category}
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragEnter={(e) => handleDragEnter(e, index)}
              onDragEnd={handleDragEnd}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => setSelectedCategoryId(selectedCategoryId === cat.id_category ? null : cat.id_category)}
              className={`shrink-0 px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all relative ${
                selectedCategoryId === cat.id_category 
                  ? 'bg-[#001D3D] text-white shadow-xl shadow-blue-900/20' 
                  : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div
        ref={scrollRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ overscrollBehaviorY: 'contain' }}
        className="flex-1 overflow-y-auto no-scrollbar px-5 pb-24 bg-transparent"
      >
        {/* Pull-to-Refresh Indicator */}
        {(pullDistance > 0 || isRefreshing) && (
          <div
            style={{ height: `${pullDistance}px` }}
            className="flex items-center justify-center overflow-hidden transition-[height] duration-150 ease-out"
          >
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gray-50 border border-gray-200/80 shadow-sm text-[#001D3D]">
              <RefreshCw
                size={14}
                className={isRefreshing ? 'animate-spin' : 'transition-transform duration-150'}
                style={!isRefreshing ? { transform: `rotate(${Math.min(180, (pullDistance / PULL_THRESHOLD) * 180)}deg)` } : undefined}
              />
              <span className="text-[11px] font-bold">
                {isRefreshing
                  ? 'Menyegarkan data...'
                  : pullDistance >= PULL_THRESHOLD
                    ? 'Lepas untuk refresh'
                    : 'Tarik ke bawah untuk refresh'}
              </span>
            </div>
          </div>
        )}
        {/* Filters & Sorting Info */}
        <div className="flex items-center justify-between mb-4 sm:mb-6">
           <div className="relative flex items-center gap-2">
              <button 
                onClick={() => setIsSortOpen(!isSortOpen)}
                className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-gray-50 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-500 hover:bg-gray-100 transition-all border border-transparent active:border-gray-200"
              >
                <ArrowUpDown size={12} />
                {activeSortLabel}
                <ChevronDown size={12} className={`transition-transform duration-300 ${isSortOpen ? 'rotate-180' : ''}`} />
              </button>
              
              {isSortOpen && (
                <div className="absolute left-0 top-full mt-2 z-[100] w-56 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200">
                   <div className="p-4 border-b border-gray-50 bg-gray-50/50">
                      <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Urutkan Berdasarkan</p>
                   </div>
                   <div className="py-2">
                     {SORT_OPTIONS.map(opt => (
                       <button
                         key={opt.id}
                         onClick={() => { setSortBy(opt.id); setIsSortOpen(false); }}
                         className={`w-full text-left px-5 py-3.5 text-xs font-bold transition-colors flex items-center justify-between ${
                           sortBy === opt.id ? 'bg-blue-50 text-[#001D3D]' : 'text-gray-600 hover:bg-gray-50'
                         }`}
                       >
                         {opt.label}
                         {sortBy === opt.id && <div className="w-1.5 h-1.5 rounded-full bg-[#001D3D]" />}
                       </button>
                     ))}
                   </div>
                </div>
              )}
           </div>
           
           <button onClick={onAddProductClick} className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center hover:bg-emerald-100 transition-colors shadow-sm">
             <Plus size={20} />
           </button>
        </div>

        {/* Items Container */}
        {sorted.length === 0 ? (
          <div className="py-20 text-center">
             <div className="w-20 h-20 bg-gray-50 rounded-[2rem] flex items-center justify-center mx-auto mb-6">
                <Package size={32} className="text-gray-200" />
             </div>
             <p className="text-sm font-black text-gray-300 uppercase tracking-widest">Katalog Kosong</p>
          </div>
        ) : (
          <div className={viewMode === 'grid' ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5" : "space-y-3"}>
            {sorted.map(menu => {
              const vars = getMenuVariants(menu);
              const hasVars = Boolean(menu.hasVariants || vars.length > 0) && vars.length > 0;

              const handleClick = () => {
                if (hasVars) {
                  setSelectedVariantMenu({
                    ...menu,
                    variants: vars
                  });
                } else {
                  onAddToCart(menu);
                }
              };
              return viewMode === 'grid' 
                ? <GridItem key={menu.id_menu} menu={menu} variants={vars} hasVars={hasVars} onClick={handleClick} onEdit={() => onEditProductClick(menu)} />
                : <ListItem key={menu.id_menu} menu={menu} variants={vars} hasVars={hasVars} onClick={handleClick} onEdit={() => onEditProductClick(menu)} />;
            })}
          </div>
        )}
      </div>

      {/* Variant Selection Modal (Matching Image 2) */}
      {selectedVariantMenu && createPortal(
        <div 
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setSelectedVariantMenu(null)}
        >
          <div 
            className="w-full max-w-md bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] p-6 pb-8 shadow-2xl space-y-5 animate-in slide-in-from-bottom-8 duration-300 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 shrink-0">
              <div>
                <h2 className="font-black text-lg text-gray-900 tracking-tight">{selectedVariantMenu.name}</h2>
                <p className="text-xs text-gray-400 font-medium">Pilih varian porsi / menu</p>
              </div>
              <button 
                onClick={() => setSelectedVariantMenu(null)}
                className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Order Type Toggle Pills (Take Away / Dine In) */}
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setVariantOrderType('takeaway')}
                className={`px-5 py-2 rounded-full text-xs font-bold transition-all ${
                  variantOrderType === 'takeaway'
                    ? 'bg-[#001D3D] text-white shadow-md shadow-blue-900/20'
                    : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Take Away
              </button>
              <button
                type="button"
                onClick={() => setVariantOrderType('dinein')}
                className={`px-5 py-2 rounded-full text-xs font-bold transition-all ${
                  variantOrderType === 'dinein'
                    ? 'bg-[#001D3D] text-white shadow-md shadow-blue-900/20'
                    : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Dine In
              </button>
            </div>

            {/* Variant List */}
            <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-gray-100 -mx-2 px-2 pb-6">
              {getMenuVariants(selectedVariantMenu).map((v) => {
                const varPrice = variantOrderType === 'takeaway'
                  ? (v.priceTakeaway || v.price)
                  : (v.priceDineIn || v.price);

                return (
                  <button
                    key={v.id || v.name}
                    type="button"
                    onClick={() => {
                      onAddToCart(selectedVariantMenu, v, variantOrderType);
                      setSelectedVariantMenu(null);
                    }}
                    className="w-full flex items-center justify-between py-4 hover:bg-blue-50/40 px-3 rounded-2xl transition-all text-left group"
                  >
                    <div>
                      <p className="font-bold text-sm text-gray-900 group-hover:text-[#001D3D] transition-colors">
                        {v.name}
                      </p>
                      <p className={`text-xs font-medium mt-0.5 ${
                        (v.stock !== null && v.stock !== undefined && v.stock !== '')
                          ? (Number(v.stock) <= 0 ? 'text-rose-500 font-bold' : Number(v.stock) <= 5 ? 'text-amber-600 font-bold' : 'text-gray-500')
                          : (selectedVariantMenu.trackStock
                              ? (selectedVariantMenu.stock <= 0 ? 'text-rose-500 font-bold' : selectedVariantMenu.stock <= 5 ? 'text-amber-600 font-bold' : 'text-gray-500')
                              : 'text-gray-400')
                      }`}>
                        {v.stock !== null && v.stock !== undefined && v.stock !== ''
                          ? (Number(v.stock) <= 0 ? `Habis (${v.stock})` : `Sisa ${v.stock} Stok`)
                          : (selectedVariantMenu.trackStock
                              ? (selectedVariantMenu.stock <= 0 ? `Habis (${selectedVariantMenu.stock})` : `Sisa ${selectedVariantMenu.stock} Stok`)
                              : 'Tersedia')}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-sm text-gray-900 group-hover:text-[#001D3D]">
                        Rp{Number(varPrice).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

function getVariantStockInfo(menu, vars) {
  const varStocks = (vars || [])
    .map(v => v?.stock)
    .filter(s => s !== null && s !== undefined && s !== '' && !isNaN(Number(s)))
    .map(Number)
  if (varStocks.length > 0) {
    return { show: true, value: varStocks.reduce((a, b) => a + b, 0) }
  }
  if (menu.trackStock) {
    return { show: true, value: Number(menu.stock || 0) }
  }
  return { show: false, value: 0 }
}

function GridItem({ menu, variants, hasVars, onClick, onEdit }) {
  const vars = variants || getMenuVariants(menu)
  const activeVars = hasVars !== undefined ? hasVars : vars.length > 0
  const varStockInfo = activeVars ? getVariantStockInfo(menu, vars) : { show: Boolean(menu.trackStock), value: Number(menu.stock || 0) }
  const isOutOfStock = varStockInfo.show && varStockInfo.value <= 0
  const displayPrice = menu.priceDineIn || menu.price || 0
  
  return (
    <div 
      onClick={onClick}
      className={`relative group animate-in fade-in zoom-in-95 duration-500 cursor-pointer ${isOutOfStock ? 'opacity-60' : ''}`}
    >
       <div 
        className="w-full aspect-square bg-gray-50 rounded-[1.5rem] border border-gray-100 overflow-hidden mb-2 relative group-active:scale-[0.97] transition-all shadow-sm hover:shadow-md"
       >
          {menu.image ? (
            <img src={menu.image} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center">
               <div className="w-8 h-8 bg-white rounded-xl flex items-center justify-center mb-1 shadow-sm">
                 <Package size={14} className="text-gray-200" />
               </div>
               <p className="text-[9px] font-black text-gray-300 uppercase tracking-tighter truncate w-full">{menu.name}</p>
            </div>
          )}
          
          {/* Badge Stok / Variant */}
          {activeVars && (
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest bg-blue-600/90 text-white backdrop-blur-md shadow-sm">
              Variant
            </div>
          )}
          {varStockInfo.show && (
            <div className={`absolute top-2 ${activeVars ? 'right-2' : 'left-2'} px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest backdrop-blur-md shadow-sm ${
              varStockInfo.value <= 0 ? 'bg-rose-500/90 text-white' : 
              varStockInfo.value <= 5 ? 'bg-amber-400/90 text-gray-900' :
              'bg-emerald-500/90 text-white'
            }`}>
              {varStockInfo.value <= 0 ? 'Habis' : `${varStockInfo.value}`}
            </div>
          )}

          <div className="absolute inset-0 bg-black/0 group-active:bg-black/5 transition-colors" />
       </div>

       <div className="px-0.5 relative">
          <p className="font-black text-[11px] text-gray-900 leading-tight mb-0.5 truncate">{menu.name}</p>
          <div className="flex items-center justify-between">
            {activeVars ? (
              <p className="font-black text-[11px] text-blue-600">{vars.length} Pilihan</p>
            ) : (
              <p className="font-black text-[11px] text-[#001D3D]">Rp{displayPrice.toLocaleString('id-ID')}</p>
            )}
            <button 
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              className="w-6 h-6 rounded-full bg-gray-50 flex items-center justify-center text-gray-300 hover:text-[#001D3D] hover:bg-blue-50 transition-all"
            >
              <Pencil size={10} />
            </button>
          </div>
       </div>
    </div>
  )
}

function ListItem({ menu, variants, hasVars, onClick, onEdit }) {
  const vars = variants || getMenuVariants(menu)
  const activeVars = hasVars !== undefined ? hasVars : vars.length > 0
  const varStockInfo = activeVars ? getVariantStockInfo(menu, vars) : { show: Boolean(menu.trackStock), value: Number(menu.stock || 0) }
  const isOutOfStock = varStockInfo.show && varStockInfo.value <= 0
  const displayPrice = menu.priceDineIn || menu.price || 0

  return (
    <div 
      className={`flex items-center gap-4 p-4 rounded-[2rem] border border-gray-100 bg-white hover:border-blue-100 transition-all shadow-sm active:scale-[0.98] animate-in slide-in-from-right-4 duration-500 cursor-pointer ${isOutOfStock ? 'opacity-60' : ''}`}
      onClick={onClick}
    >
      <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden border border-gray-100 text-gray-500 font-black text-base">
        {menu.image ? (
          <img src={menu.image} className="w-full h-full object-cover" />
        ) : (
          <span>{menu.name.slice(0, 2).toUpperCase()}</span>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-black text-sm text-gray-900 leading-none mb-1.5 truncate">{menu.name}</p>
        <div className="flex items-center gap-2">
          {activeVars && (
            <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full">Variant</span>
          )}
          {varStockInfo.show && (
            <span className={`text-[10px] font-bold ${
              varStockInfo.value <= 0 ? 'text-rose-500 font-black' :
              varStockInfo.value <= 5 ? 'text-amber-600' : 'text-gray-500'
            }`}>
              {varStockInfo.value <= 0 ? `Habis (${varStockInfo.value})` : `Sisa ${varStockInfo.value} Stok`}
            </span>
          )}
        </div>
        <div className="mt-1">
          {activeVars ? (
            <p className="text-xs font-black text-blue-600">{vars.length} Pilihan Harga</p>
          ) : (
            <p className="text-xs font-black text-[#001D3D]">Rp{displayPrice.toLocaleString('id-ID')}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button 
          onClick={(e) => { e.stopPropagation(); onEdit(); }}
          className="w-9 h-9 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-300 hover:text-[#001D3D] hover:bg-blue-50 transition-all"
        >
          <Pencil size={14} />
        </button>
        <div className="w-10 h-10 rounded-2xl border border-gray-200 flex items-center justify-center text-gray-600 bg-white hover:bg-blue-50 hover:border-blue-200 transition-colors shadow-sm">
          <Plus size={18} />
        </div>
      </div>
    </div>
  )
}
