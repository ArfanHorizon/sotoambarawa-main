import { Calculator as CalcIcon, LayoutGrid } from 'lucide-react'

export default function BottomNav({ activeTab, onTabChange }) {
  const tabs = [
    { id: 'katalog', label: 'Katalog', Icon: LayoutGrid },
    { id: 'manual', label: 'Manual', Icon: CalcIcon },
  ]

  return (
    <nav className="shrink-0 bg-white/70 backdrop-blur-xl border-t border-white/50 shadow-[0_-4px_30px_rgba(0,0,0,0.03)] flex z-50 safe-bottom md:hidden pb-safe">
      {tabs.map(({ id, label, Icon }) => {
        const isActive = activeTab === id
        return (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-3 relative transition-colors ${
              isActive ? 'text-[#001D3D]' : 'text-gray-400 hover:text-gray-600 active:text-gray-700'
            }`}
            aria-label={label}
            aria-selected={isActive}
          >
            {isActive && (
              <div className="absolute top-0 left-4 right-4 h-0.5 bg-[#001D3D] rounded-full" />
            )}
            <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
            <span className={`text-[11px] font-bold ${isActive ? 'text-[#001D3D]' : ''}`}>
              {label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
