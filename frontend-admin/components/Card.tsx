import React from 'react';
import { Info } from 'lucide-react';

interface CardProps {
  title: string;
  tooltip?: string;
  children: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}

const Card: React.FC<CardProps> = ({ title, tooltip, children, className = '', icon }) => {
  return (
    <div className={`bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-300 flex flex-col relative ${className}`}>
      {/* Decorative subtle blob (clipped inside its own wrapper so tooltip can overflow freely) */}
      <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none">
        <div className="absolute -right-8 -top-8 w-24 h-24 bg-emerald-50/60 rounded-full blur-2xl opacity-50"></div>
      </div>
      
      <div className="flex items-center gap-2 mb-3 z-20">
        {icon && <div className="text-emerald-500 bg-emerald-50 p-1.5 rounded-lg shrink-0">{icon}</div>}
        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide">{title}</p>
        
        {tooltip && (
          <div className="ml-auto group relative flex items-center shrink-0">
            <Info size={16} className="text-gray-300 hover:text-emerald-500 transition-colors cursor-help" />
            <div className="absolute right-0 bottom-full mb-2.5 w-56 bg-gray-900/95 backdrop-blur-sm text-white text-[11px] font-medium leading-relaxed rounded-xl py-2.5 px-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none translate-y-1 group-hover:translate-y-0 shadow-xl z-50">
              {tooltip}
              <div className="absolute top-full right-1.5 -mt-px border-4 border-transparent border-t-gray-900/95"></div>
            </div>
          </div>
        )}
      </div>
      
      <div className="flex-grow flex flex-col justify-start relative z-10">
        {children}
      </div>
    </div>
  );
};

export default Card;