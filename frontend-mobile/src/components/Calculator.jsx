import { useState } from 'react'
import { Delete, X, Plus, Sparkles, MessageSquare, CheckCircle2, ChevronRight } from 'lucide-react'

export default function Calculator({ onAddManual }) {
  const [amount, setAmount] = useState('0');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [description, setDescription] = useState('');

  const handlePress = (val) => {
    if (amount === '0') {
      if (val !== '0' && val !== '000') {
        setAmount(val);
      }
    } else {
      if (amount.length < 10) { // Limit to 10 digits
        setAmount(prev => prev + val);
      }
    }
  }

  const handleDelete = () => {
    if (amount.length > 1) {
      setAmount(amount.slice(0, -1));
    } else {
      setAmount('0');
    }
  }

  const handleClear = () => {
    setAmount('0');
  }

  const handleTambahClick = () => {
    const numericAmount = parseInt(amount);
    if (numericAmount > 0) {
      setIsModalOpen(true);
    }
  }

  const handleConfirmAdd = () => {
    const numericAmount = parseInt(amount);
    if (onAddManual) onAddManual(numericAmount, description || 'Item Manual');
    setAmount('0');
    setDescription('');
    setIsModalOpen(false);
  }

  return (
    <div className="flex flex-col h-full bg-white flex-1 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />

      {/* Immersive Display Area */}
      <div className="flex-1 flex flex-col justify-end p-8 bg-white relative z-10">
         <div className="flex items-center gap-3 mb-4 animate-in fade-in slide-in-from-left duration-700">
            <div className="w-8 h-8 bg-blue-50 rounded-xl flex items-center justify-center text-[#001D3D]">
               <Sparkles size={16} />
            </div>
            <span className="text-[10px] font-black text-gray-300 uppercase tracking-[0.4em]">Manual Transaction Input</span>
         </div>
         
         <div className="relative group">
            <div className="absolute -left-6 top-1/2 -translate-y-1/2 w-1.5 h-12 bg-[#001D3D] rounded-full group-hover:h-16 transition-all duration-500" />
            <div className="w-full text-right flex items-baseline justify-end gap-3">
              <span className="text-3xl font-black text-[#001D3D]/30 tracking-tight uppercase">Rp</span> 
              <h1 className="text-7xl font-black tracking-tighter text-[#001D3D] leading-none">
                {parseInt(amount || '0').toLocaleString('id-ID')}
              </h1>
            </div>
         </div>
      </div>

      {/* Premium Ergonomic Keypad */}
      <div className="bg-white px-6 pb-10 pt-4 relative z-10">
        <div className="grid grid-cols-4 gap-3">
          {/* Row 1 */}
          <KeyButton onClick={() => handlePress('1')} label="1" />
          <KeyButton onClick={() => handlePress('2')} label="2" />
          <KeyButton onClick={() => handlePress('3')} label="3" />
          <KeyButton onClick={handleDelete} icon={<Delete size={24} />} isSecondary />

          {/* Row 2 */}
          <KeyButton onClick={() => handlePress('4')} label="4" />
          <KeyButton onClick={() => handlePress('5')} label="5" />
          <KeyButton onClick={() => handlePress('6')} label="6" />
          <KeyButton onClick={handleClear} label="C" isSecondary />

          {/* Row 3 */}
          <KeyButton onClick={() => handlePress('7')} label="7" />
          <KeyButton onClick={() => handlePress('8')} label="8" />
          <KeyButton onClick={() => handlePress('9')} label="9" />
          <button 
            onClick={handleTambahClick} 
            className="row-span-2 bg-[#ffc300] text-[#001D3D] rounded-[2rem] flex flex-col items-center justify-center gap-3 shadow-2xl shadow-amber-400/30 hover:scale-[1.02] active:scale-95 transition-all group border border-amber-300"
          >
            <div className="w-12 h-12 bg-[#001D3D] text-white rounded-2xl flex items-center justify-center group-hover:rotate-90 transition-transform duration-500 shadow-lg shadow-blue-900/10">
               <Plus size={24} />
            </div>
            <span className="font-black text-[10px] uppercase tracking-[0.2em]">Tambah</span>
          </button>

          {/* Row 4 */}
          <KeyButton onClick={() => handlePress('000')} label="000" />
          <KeyButton onClick={() => handlePress('0')} label="0" />
          <KeyButton onClick={() => handlePress('00')} label="00" />
        </div>
      </div>

      {/* High-Fidelity Description Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[#001D3D]/40 z-[500] flex items-end justify-center backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setIsModalOpen(false)}>
          <div className="bg-white rounded-t-[3.5rem] w-full max-w-md p-10 space-y-10 animate-in slide-in-from-bottom duration-500 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-black text-3xl tracking-tighter text-[#001D3D]">Order Note</h3>
                <p className="text-[9px] text-gray-300 font-black uppercase tracking-[0.3em] mt-1">Define Manual Product Details</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="w-14 h-14 flex items-center justify-center bg-gray-50 rounded-2xl text-gray-400 hover:text-[#001D3D] transition-all active:scale-90"><X size={28} /></button>
            </div>

            <div className="bg-gray-50/50 rounded-[2.5rem] p-8 border border-gray-100 flex flex-col gap-4 relative overflow-hidden">
               <div className="absolute top-0 right-0 w-32 h-32 bg-white rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
               
               <div className="flex items-center gap-4 relative z-10 mb-2">
                  <div className="w-12 h-12 bg-white rounded-[1.2rem] flex items-center justify-center text-[#001D3D] shadow-xl shadow-blue-900/5">
                     <MessageSquare size={20} />
                  </div>
                  <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Description Annotation</span>
               </div>

               <textarea
                autoFocus
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Es Teh Manis / Soto Special.."
                className="w-full bg-transparent border-none focus:ring-0 text-[#001D3D] font-black text-xl placeholder:text-gray-200 resize-none min-h-[120px] relative z-10"
               />
            </div>

            <div className="pt-4">
               <button 
                onClick={handleConfirmAdd}
                className="w-full bg-[#001D3D] text-white rounded-[2rem] py-6 font-black text-xs uppercase tracking-[0.3em] shadow-2xl shadow-blue-900/30 flex items-center justify-center gap-4 group active:scale-95 transition-all"
              >
                <CheckCircle2 size={20} />
                Confirm Addition
                <ChevronRight size={18} className="opacity-30 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function KeyButton({ onClick, label, icon, isSecondary = false }) {
  return (
    <button
      onClick={onClick}
      className={`h-20 rounded-[2rem] flex items-center justify-center text-2xl font-black transition-all active:scale-90 hover:scale-[1.02] border-2 shadow-sm ${
        isSecondary 
          ? 'bg-gray-50 border-transparent text-gray-400 hover:bg-gray-100' 
          : 'bg-white border-gray-50 text-[#001D3D] hover:border-[#001D3D] shadow-blue-900/5'
      }`}
    >
      {icon ? icon : label}
    </button>
  )
}
