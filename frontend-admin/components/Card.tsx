import React from 'react';

interface CardProps {
  title: string;
  tooltip?: string;
  children: React.ReactNode;
  className?: string;
}

const Card: React.FC<CardProps> = ({ title, tooltip, children, className }) => {
  return (
    <div className={`bg-white rounded-lg shadow-sm p-5 border border-gray-200 flex flex-col ${className}`}>
      <div className="flex items-center">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        {tooltip && (
          <div className="ml-1.5 group relative">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
            <div className="absolute bottom-full mb-2 w-48 bg-gray-800 text-white text-xs rounded py-1 px-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
              {tooltip}
            </div>
          </div>
        )}
      </div>
      <div className="mt-2 flex-grow flex flex-col justify-center">
        {children}
      </div>
    </div>
  );
};

export default Card;