import React, { useState, useRef, useEffect } from 'react';
import CheckIcon from './icons/CheckIcon';

interface DropdownOption {
  id: string;
  label: string;
}

interface DropdownProps {
  options: DropdownOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
}

const Dropdown: React.FC<DropdownProps> = ({ options, selectedValue, onSelect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  const selectedOption = options.find(opt => opt.id === selectedValue);

  return (
    <div className="relative w-72" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(prev => !prev)}
        className="flex items-center justify-between w-full p-2.5 bg-white border border-gray-300 rounded-lg text-sm text-left focus:ring-blue-500 focus:border-blue-500"
      >
        <span className="text-gray-800">{selectedOption?.label}</span>
        <svg className={`w-4 h-4 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
        </svg>
      </button>
      {isOpen && (
        <div className="absolute top-full mt-2 w-full bg-white rounded-lg shadow-xl border border-gray-200 py-1 z-50">
          {options.map(option => (
            <a
              href="#"
              key={option.id}
              onClick={(e) => {
                e.preventDefault();
                onSelect(option.id);
                setIsOpen(false);
              }}
              className="flex items-center justify-between px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
            >
              {option.label}
              {selectedValue === option.id && <CheckIcon className="w-4 h-4 text-green-600" />}
            </a>
          ))}
        </div>
      )}
    </div>
  );
};

export default Dropdown;