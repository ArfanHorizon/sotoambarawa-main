import { useState, useMemo } from 'react'
import { Plus } from 'lucide-react'

// Elegant yellow accent: #facc15 (tailwind yellow-400), background: white/black

export default function MenuCatalog({ menus, onAddToCart }) {
  const [activeCategory, setActiveCategory] = useState("Semua");
  
  // Extract unique categories
  const categories = useMemo(() => {
    const cats = new Set(menus.map(m => m.category));
    return ["Semua", ...Array.from(cats)];
  }, [menus]);

  const filteredMenus = useMemo(() => {
    if (activeCategory === "Semua") return menus;
    return menus.filter(m => m.category === activeCategory);
  }, [menus, activeCategory]);

  return (
    <div className="mt-6">
      {/* Category Pills */}
      <div className="flex gap-2 mb-6 overflow-x-auto no-scrollbar pb-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
              activeCategory === cat 
                ? 'bg-black text-yellow-400 shadow-md ring-2 ring-black/5' 
                : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Menu Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-20">
        {filteredMenus.map((menu) => (
          <div 
            key={menu.id} 
            onClick={() => onAddToCart(menu)}
            className="group bg-white border border-gray-100 rounded-3xl p-3 flex flex-col cursor-pointer hover:shadow-xl hover:border-yellow-200 transition-all duration-300 relative overflow-hidden"
          >
            {/* Image Placeholder (Can be replaced with actual images later) */}
            <div className="w-full aspect-square bg-gray-50 rounded-2xl mb-3 flex items-center justify-center relative overflow-hidden group-hover:bg-yellow-50 transition-colors">
               <span className="text-4xl">🍲</span>
               {/* Quick Add overlay */}
               <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                 <div className="bg-yellow-400 text-black rounded-full p-2 transform scale-50 group-hover:scale-100 transition-transform duration-300">
                    <Plus size={24} className="stroke-[3px]" />
                 </div>
               </div>
            </div>
            
            <div className="px-1 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-gray-900 leading-tight mb-1">{menu.name}</h3>
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">{menu.category}</p>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="font-black text-lg tracking-tight">
                  Rp {(menu.price).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>
        ))}
        {filteredMenus.length === 0 && (
          <div className="col-span-full py-12 text-center text-gray-400 font-medium">
            Tidak ada menu dalam kategori ini.
          </div>
        )}
      </div>
    </div>
  )
}
