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
    <div className={`bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-300 flex flex-col relative overflow-hidden ${className}`}>
      {/* Decorative gradient blob */}
      <div className="absolute -right-8 -top-8 w-24 h-24 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-full blur-2xl opacity-50 pointer-events-none"></div>
      
      <div className="flex items-center gap-2 mb-3 z-10">
        {icon && <div className="text-emerald-500 bg-emerald-50 p-1.5 rounded-lg">{icon}</div>}
        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide">{title}</p>
        
        {tooltip && (
          <div className="ml-auto group relative flex items-center">
            <Info size={16} className="text-gray-300 hover:text-emerald-500 transition-colors cursor-help" />
            <div className="absolute right-0 bottom-full mb-2 w-48 bg-gray-900/95 backdrop-blur-sm text-white text-[11px] font-medium rounded-xl py-2 px-3 opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none translate-y-1 group-hover:translate-y-0 shadow-xl z-20">
              {tooltip}
              <div className="absolute top-full right-1.5 -mt-1 border-4 border-transparent border-t-gray-900/95"></div>
            </div>
          </div>
        )}
      </div>
      
      <div className="flex-grow flex flex-col justify-center relative z-10">
        {children}
      </div>
    </div>
  );
};

export default Card;