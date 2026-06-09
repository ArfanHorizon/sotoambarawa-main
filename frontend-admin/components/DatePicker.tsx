import React, { useState, useEffect, useRef } from 'react';
import CalendarIcon from './icons/CalendarIcon';

interface DatePickerProps {
  value: string; // Expects "YYYY-MM-DD"
  onChange: (date: string) => void;
}

const MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const DatePicker: React.FC<DatePickerProps> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  // The time zone issue with new Date('YYYY-MM-DD') is handled by adding 'T00:00:00'
  const initialDate = new Date(`${value}T00:00:00`);
  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);
  const [viewDate, setViewDate] = useState<Date>(initialDate);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  useEffect(() => {
    const newSelectedDate = new Date(`${value}T00:00:00`);
    setSelectedDate(newSelectedDate);
    setViewDate(newSelectedDate);
  }, [value]);

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const handlePrevMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  const handleNextMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));

  const handleDateClick = (day: number) => {
    const clickedDate = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);
    // Adjust for timezone offset to get YYYY-MM-DD in local time
    clickedDate.setMinutes(clickedDate.getMinutes() - clickedDate.getTimezoneOffset());
    onChange(clickedDate.toISOString().split('T')[0]);
    setIsOpen(false);
  };
  
  const renderCalendar = () => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    const blanks = Array(firstDay).fill(null);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const isSameDay = (d1: Date, d2: Date) => d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
    
    return (
        <div className="absolute top-full mt-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200 p-4 z-10"
             onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
                <button type="button" onClick={handlePrevMonth} className="p-2 rounded-full hover:bg-gray-100">&lt;</button>
                <span className="font-semibold text-gray-800">{MONTH_NAMES[month]} {year}</span>
                <button type="button" onClick={handleNextMonth} className="p-2 rounded-full hover:bg-gray-100">&gt;</button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-sm">
                {DAY_NAMES.map(day => <div key={day} className="font-medium text-gray-500">{day}</div>)}
                {blanks.map((_, i) => <div key={`blank-${i}`}></div>)}
                {days.map(day => {
                    const currentDate = new Date(year, month, day);
                    const isSelected = selectedDate && isSameDay(currentDate, selectedDate);
                    
                    return (
                        <button 
                            type="button"
                            key={day} 
                            onClick={() => handleDateClick(day)} 
                            className={`p-2 rounded-md ${isSelected ? 'bg-emerald-600 text-white' : 'hover:bg-gray-100'}`}
                        >
                            {day}
                        </button>
                    )
                })}
            </div>
        </div>
    );
  };
  
  const formatDate = (date: Date) => {
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg text-sm text-left focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
      >
        <div className="flex items-center">
            <CalendarIcon className="w-4 h-4 text-gray-500 mr-3" />
            <span className="text-gray-900">
                {formatDate(selectedDate)}
            </span>
        </div>
        <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
      </button>
      {isOpen && renderCalendar()}
    </div>
  );
};

export default DatePicker;