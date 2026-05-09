
import React, { useState, useEffect, useRef } from 'react';
import CalendarIcon from './icons/CalendarIcon';
import Button from './Button';

interface DateRangePickerProps {
  onApply: (startDate: Date | null, endDate: Date | null) => void;
}

const MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const DateRangePicker: React.FC<DateRangePickerProps> = ({ onApply }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewDate, setViewDate] = useState(new Date(2025, 10, 26));
  const [startDate, setStartDate] = useState<Date | null>(new Date(2025, 10, 20));
  const [endDate, setEndDate] = useState<Date | null>(new Date(2025, 10, 26));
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
  
  const handleApply = () => {
      onApply(startDate, endDate);
      setIsOpen(false);
  }

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const handlePrevMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  const handleNextMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));

  const handleDateClick = (day: number) => {
    const clickedDate = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);
    if (!startDate || (startDate && endDate)) {
      setStartDate(clickedDate);
      setEndDate(null);
    } else if (startDate && !endDate) {
      if (clickedDate < startDate) {
        setEndDate(startDate);
        setStartDate(clickedDate);
      } else {
        setEndDate(clickedDate);
      }
    }
  };
  
  const renderCalendar = () => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    const blanks = Array(firstDay).fill(null);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const isSameDay = (d1: Date, d2: Date) => d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
    const today = new Date();

    return (
        <div className="absolute top-full mt-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200 p-4 z-10"
             onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
                <button onClick={handlePrevMonth} className="p-2 rounded-full hover:bg-gray-100">&lt;</button>
                <span className="font-semibold text-gray-800">{MONTH_NAMES[month]} {year}</span>
                <button onClick={handleNextMonth} className="p-2 rounded-full hover:bg-gray-100">&gt;</button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-sm">
                {DAY_NAMES.map(day => <div key={day} className="font-medium text-gray-500">{day}</div>)}
                {blanks.map((_, i) => <div key={`blank-${i}`}></div>)}
                {days.map(day => {
                    const currentDate = new Date(year, month, day);
                    const isSelectedStart = startDate && isSameDay(currentDate, startDate);
                    const isSelectedEnd = endDate && isSameDay(currentDate, endDate);
                    const isInRange = startDate && endDate && currentDate > startDate && currentDate < endDate;
                    const isToday = isSameDay(currentDate, new Date(2025, 10, 26));
                    
                    let bgClass = '';
                    if (isSelectedStart || isSelectedEnd) bgClass = 'bg-blue-500 text-white rounded-md';
                    else if (isInRange) bgClass = 'bg-blue-100 text-blue-800 rounded-md';
                    else if (isToday) bgClass = 'bg-blue-200 text-blue-800 rounded-md';
                    
                    return (
                        <button key={day} onClick={() => handleDateClick(day)} 
                                className={`p-2 hover:bg-gray-100 rounded-md relative ${bgClass}`}>
                            {day}
                            {isToday && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[8px]">{isSelectedStart || isSelectedEnd || isInRange ? 'Hari Ini' : ''}</span>}
                        </button>
                    )
                })}
            </div>
            <div className="mt-4 pt-4 border-t">
                <Button onClick={handleApply} className="w-full">Tampilkan</Button>
            </div>
        </div>
    );
  };
  
  const formatDate = (date: Date | null) => date ? date.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '/') : '';

  return (
    <div ref={wrapperRef} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full p-2.5 bg-white border border-gray-300 rounded-lg text-sm text-left focus:ring-blue-500 focus:border-blue-500"
      >
        <div className="flex items-center">
            <CalendarIcon className="w-5 h-5 text-gray-500 mr-2" />
            <span className="text-gray-800">
                {startDate && endDate ? `${formatDate(startDate)} - ${formatDate(endDate)}` : 'Pilih Tanggal'}
            </span>
        </div>
        <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
      </button>
      {isOpen && renderCalendar()}
    </div>
  );
};

export default DateRangePicker;