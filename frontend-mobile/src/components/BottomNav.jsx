import { Calculator as CalcIcon, LayoutGrid } from 'lucide-react'

export default function BottomNav({ activeTab, onTabChange }) {
  const tabs = [
    { id: 'katalog', label: 'Katalog', Icon: LayoutGrid },
    { id: 'manual', label: 'Manual', Icon: CalcIcon },
  ]

  return (
    <nav className="shrink-0 bg-white/80 backdrop-blur-md border-t border-gray-100 flex z-[200] safe-bottom md:hidden px-4">
      {tabs.map(({ id, label, Icon }) => {
        const isActive = activeTab === id
        return (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-3 relative transition-all group ${
              isActive ? 'text-[#001D3D]' : 'text-gray-300 hover:text-gray-500'
            }`}
            aria-label={label}
            aria-selected={isActive}
          >
            {isActive && (
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-[#ffc300] rounded-full shadow-[0_0_15px_rgba(255,195,0,0.6)] animate-in slide-in-from-top-1 duration-300" />
            )}
            
            <div className={`transition-transform duration-300 ${isActive ? 'scale-110 -translate-y-0.5' : 'group-active:scale-90'}`}>
               <Icon size={20} strokeWidth={isActive ? 2.8 : 2} />
            </div>

            <span className={`text-[9px] font-black uppercase tracking-[0.15em] transition-all ${isActive ? 'opacity-100' : 'opacity-40'}`}>
              {label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
