import { useState, useMemo } from 'react'
import { 
  Search, Filter, Plus, Pencil, Package, List, LayoutGrid, Trash2, 
  ChevronRight, ArrowUpDown, Edit3, X, AlertCircle, ShoppingCart 
} from 'lucide-react'

export default function KatalogList({ 
  products, 
  categories, 
  onAddToCart, 
  onAddProduct, 
  onEditProduct,
  onDeleteProduct 
}) {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [viewMode, setViewMode] = useState('grid') // 'grid' | 'list'
  const [sortBy, setSortBy] = useState('name') // 'name' | 'price' | 'stock'

  const filtered = useMemo(() => {
    return products.filter(p => {
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase())
      const matchCat = selectedCategory === 'all' || p.category_id === selectedCategory
      return matchSearch && matchCat
    })
  }, [products, search, selectedCategory])

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'price') return (a.price || 0) - (b.price || 0)
      if (sortBy === 'stock') return (a.stock || 0) - (b.stock || 0)
      return 0
    })
  }, [filtered, sortBy])

  const onEditProductClick = (product) => {
    onEditProduct(product)
  }

  return (
    <div className="flex flex-col h-full bg-white relative overflow-hidden">
      {/* Search & Filters — Fixed Header Style */}
      <div className="shrink-0 p-4 space-y-3 bg-white/80 backdrop-blur-md sticky top-0 z-50 border-b border-gray-50">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-[#001D3D] transition-colors" size={16} />
            <input
              type="text"
              placeholder="Search catalog..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-gray-50 border-transparent focus:bg-white focus:border-blue-100 rounded-xl py-2.5 pl-11 pr-4 text-xs font-black text-[#001D3D] placeholder-gray-300 transition-all shadow-inner group-hover:bg-gray-100/50"
            />
          </div>
          <button 
            onClick={() => setViewMode(v => v === 'grid' ? 'list' : 'grid')}
            className="w-10 h-10 flex items-center justify-center bg-gray-50 rounded-xl text-[#001D3D] active:scale-90 transition-all border border-gray-100 shadow-sm"
          >
            {viewMode === 'grid' ? <List size={18} /> : <LayoutGrid size={18} />}
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`shrink-0 px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${
              selectedCategory === 'all'
                ? 'bg-[#001D3D] text-white shadow-lg shadow-blue-900/20'
                : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
            }`}
          >
            All Items
          </button>
          {categories.map(cat => (
            <button
              key={cat.id_category}
              onClick={() => setSelectedCategory(cat.id_category)}
              className={`shrink-0 px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${
                selectedCategory === cat.id_category
                  ? 'bg-[#001D3D] text-white shadow-lg shadow-blue-900/20'
                  : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Product Feed */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 pb-32">
        <div className="flex items-center justify-between mb-4">
           <div className="flex items-center gap-2">
              <div className="w-1 h-4 bg-[#ffc300] rounded-full" />
              <h2 className="font-black text-[10px] text-gray-300 uppercase tracking-[0.3em]">
                {filtered.length} Items Available
              </h2>
           </div>
           <button 
            onClick={onAddProduct}
            className="flex items-center gap-2 bg-[#001D3D] text-white px-3 py-1.5 rounded-lg active:scale-95 transition-all shadow-xl shadow-blue-900/10 border border-blue-900 group"
           >
              <Plus size={14} className="group-hover:rotate-90 transition-transform" />
              <span className="font-black uppercase tracking-widest text-[9px]">Add Item</span>
           </button>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center animate-in fade-in zoom-in-95 duration-700">
             <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4 border-2 border-dashed border-gray-100">
                <Package size={24} className="text-gray-200" />
             </div>
             <h3 className="font-black text-gray-400 text-xs uppercase tracking-[0.3em]">No Items Matched</h3>
             <p className="text-[9px] text-gray-300 font-bold mt-2 uppercase tracking-widest">Refine your search or filters</p>
          </div>
        ) : (
          <div className={viewMode === 'grid' ? "grid grid-cols-2 gap-3" : "space-y-3"}>
            {sorted.map(menu => (
              viewMode === 'grid' 
                ? <GridItem key={menu.id_menu} menu={menu} onClick={() => onAddToCart(menu)} onEdit={() => onEditProductClick(menu)} />
                : <ListItem key={menu.id_menu} menu={menu} onClick={() => onAddToCart(menu)} onEdit={() => onEditProductClick(menu)} />
            ))}
          </div>
        )}
      </div>

      {/* Decorative Blur Background Elements */}
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-50/30 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />
    </div>
  )
}

function GridItem({ menu, onClick, onEdit }) {
  const isOutOfStock = menu.trackStock && menu.stock <= 0
  const displayPrice = menu.priceDineIn || menu.price || 0
  
  return (
    <div className={`relative group animate-in fade-in zoom-in-95 duration-700 ${isOutOfStock ? 'opacity-60' : ''}`}>
       <div 
        onClick={onClick}
        className="w-full aspect-[5/4] bg-gray-50/80 rounded-lg border border-gray-100 overflow-hidden mb-2 relative cursor-pointer active:scale-[0.96] transition-all duration-300 shadow-sm hover:shadow-2xl hover:border-blue-100 group"
       >
          {menu.image ? (
            <img src={menu.image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" alt={menu.name} />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-white/50">
               <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center mb-1 shadow-xl shadow-blue-900/5 group-hover:rotate-12 transition-transform duration-500">
                 <Package size={16} className="text-gray-200" />
               </div>
               <p className="text-[8px] font-black text-gray-300 uppercase tracking-tighter truncate w-full">{menu.name}</p>
            </div>
          )}
          
          {/* Status Overlay */}
          {menu.trackStock && (
            <div className={`absolute top-2 left-2 px-2 py-1 rounded text-[8px] font-black uppercase tracking-widest backdrop-blur-md shadow-2xl border border-white/20 transition-all ${
              menu.stock <= 0 ? 'bg-rose-500/90 text-white' : 
              menu.stock <= 5 ? 'bg-amber-400/90 text-[#001D3D]' :
              'bg-[#001D3D]/80 text-white'
            }`}>
              {menu.stock <= 0 ? 'Habis' : `${menu.stock} Pcs`}
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
       </div>

       <div className="px-1 relative">
          <div className="flex justify-between items-start mb-0.5 gap-1.5">
             <p onClick={onClick} className="font-black text-xs text-[#001D3D] leading-tight tracking-tight flex-1 cursor-pointer hover:text-blue-600 transition-colors line-clamp-1">{menu.name}</p>
             <button 
                onClick={(e) => { e.stopPropagation(); onEdit(); }}
                className="shrink-0 w-6 h-6 rounded-full bg-gray-50 flex items-center justify-center text-gray-300 hover:text-[#001D3D] hover:bg-white transition-all active:scale-90 border border-transparent hover:border-gray-100"
             >
                <Pencil size={10} />
             </button>
          </div>
          <p className="font-black text-xs text-[#001D3D]/60 tracking-tighter">Rp{displayPrice.toLocaleString('id-ID')}</p>
       </div>
    </div>
  )
}

function ListItem({ menu, onClick, onEdit }) {
  const isOutOfStock = menu.trackStock && menu.stock <= 0
  const displayPrice = menu.priceDineIn || menu.price || 0

  return (
    <div 
      className={`flex items-center gap-4 p-3 rounded-xl border border-gray-100 bg-white hover:border-[#001D3D] transition-all duration-500 shadow-sm hover:shadow-2xl active:scale-[0.98] animate-in slide-in-from-right-8 duration-700 relative overflow-hidden group ${isOutOfStock ? 'opacity-60' : ''}`}
    >
      <div className="absolute top-0 right-0 w-24 h-24 bg-gray-50 rounded-full blur-xl translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
      
      <div onClick={onClick} className="w-14 h-14 bg-gray-50 rounded-lg flex items-center justify-center shrink-0 overflow-hidden border border-gray-100 cursor-pointer shadow-inner">
        {menu.image ? (
          <img src={menu.image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" alt={menu.name} />
        ) : (
          <Package size={24} className="text-gray-200 group-hover:scale-110 transition-transform duration-500" />
        )}
      </div>

      <div onClick={onClick} className="flex-1 min-w-0 cursor-pointer relative z-10">
        <p className="font-black text-sm text-[#001D3D] leading-none mb-2 tracking-tighter truncate group-hover:translate-x-1 transition-transform duration-300">{menu.name}</p>
        <div className="flex items-center gap-2">
          <span className="text-[8px] font-black text-blue-500 uppercase tracking-widest bg-blue-50/50 px-2 py-1 rounded-lg border border-blue-100/50">
            {menu.categoryName || 'General'}
          </span>
          {menu.trackStock && (
            <div className="flex items-center gap-1 bg-gray-50 px-2 py-1 rounded-lg border border-gray-100">
               <div className={`w-1 h-1 rounded-full ${menu.stock <= 0 ? 'bg-rose-500' : 'bg-emerald-500'}`} />
               <span className={`text-[8px] font-black uppercase tracking-widest ${menu.stock <= 0 ? 'text-rose-500' : 'text-gray-400'}`}>
                {menu.stock} Pcs
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="text-right flex items-center gap-4 shrink-0 relative z-10">
        <div className="flex flex-col items-end">
           <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest mb-0.5">Price</p>
           <p className="font-black text-base text-[#001D3D] tracking-tighter leading-none">Rp{displayPrice.toLocaleString('id-ID')}</p>
        </div>
        <button 
          onClick={(e) => { e.stopPropagation(); onEdit(); }}
          className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center text-gray-300 hover:text-white hover:bg-[#001D3D] transition-all duration-500 active:scale-90 border border-transparent hover:border-blue-900 shadow-sm"
        >
          <Pencil size={14} />
        </button>
      </div>
    </div>
  )
}
