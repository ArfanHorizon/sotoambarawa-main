import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Delete } from 'lucide-react'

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
      setAmount(prev => prev + val);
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
    if (onAddManual) onAddManual(numericAmount, description);
    setAmount('0');
    setDescription('');
    setIsModalOpen(false);
  }

  return (
    <div className="flex flex-col h-full bg-gray-50 flex-1">
      {/* Display Area */}
      <div className="flex-1 flex flex-col justify-end p-4 sm:p-6 bg-gray-50 min-h-[18vh] sm:min-h-[25vh]">
        <div className="w-full text-right font-bold text-3xl sm:text-5xl tracking-tight text-gray-200">
          <span className="text-2xl sm:text-3xl mr-1">Rp</span> 
          <span className="text-gray-800">{parseInt(amount || '0').toLocaleString('id-ID')}</span>
        </div>
      </div>

      {/* Numpad */}
      <div className="bg-white border-t border-gray-200 shrink-0">
        <div className="grid grid-cols-4 border-b border-gray-100 max-w-2xl mx-auto">
          {/* Row 1 */}
          <button onClick={() => handlePress('1')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">1</button>
          <button onClick={() => handlePress('2')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">2</button>
          <button onClick={() => handlePress('3')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">3</button>
          <button onClick={handleDelete} className="py-3.5 sm:py-5 lg:py-6 border-b border-gray-100 flex items-center justify-center text-gray-400 hover:bg-gray-50 active:bg-gray-100 row-span-2 transition-colors">
            <Delete size={24} strokeWidth={2} className="text-gray-400 sm:w-7 sm:h-7" />
          </button>

          {/* Row 2 */}
          <button onClick={() => handlePress('4')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">4</button>
          <button onClick={() => handlePress('5')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">5</button>
          <button onClick={() => handlePress('6')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">6</button>

          {/* Row 3 */}
          <button onClick={() => handlePress('7')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">7</button>
          <button onClick={() => handlePress('8')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">8</button>
          <button onClick={() => handlePress('9')} className="py-3.5 sm:py-5 lg:py-6 border-r border-b border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">9</button>
          <button 
            onClick={handleTambahClick} 
            disabled={amount === '0'}
            className={`py-3.5 sm:py-5 lg:py-6 border-l border-gray-100 flex items-center justify-center row-span-2 transition-colors ${
              amount !== '0' 
                ? 'bg-[#001D3D] hover:bg-blue-900 active:bg-blue-950 text-white cursor-pointer' 
                : 'bg-[#E5E7EB] text-gray-400 cursor-not-allowed'
            }`}
          >
            <span className="font-bold text-xs sm:text-sm">Tambah</span>
          </button>

          {/* Row 4 */}
          <button onClick={handleClear} className="py-3.5 sm:py-5 lg:py-6 border-r border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">C</button>
          <button onClick={() => handlePress('0')} className="py-3.5 sm:py-5 lg:py-6 border-r border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">0</button>
          <button onClick={() => handlePress('000')} className="py-3.5 sm:py-5 lg:py-6 border-r border-gray-100 text-[#003B5C] font-semibold text-lg sm:text-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">000</button>
        </div>
      </div>

      {/* Keterangan Modal */}
      {isModalOpen && createPortal(
        <div className="fixed inset-0 bg-black/60 z-[200] flex items-center justify-center p-4 sm:p-6 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl transition-all scale-100">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-gray-800">Keterangan</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100">
                  <X size={24} />
                </button>
              </div>
              
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <textarea
                  autoFocus
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: teajus"
                  className="w-full bg-transparent border-none focus:ring-0 text-gray-800 placeholder-gray-300 text-lg md:text-xl resize-none min-h-[100px]"
                ></textarea>
              </div>
            </div>

            <div className="p-6 bg-gray-50 border-t border-gray-100">
              <button 
                onClick={handleConfirmAdd}
                className="w-full bg-[#001D3D] text-white font-bold py-4 rounded-2xl shadow-xl shadow-blue-900/10 active:scale-[0.98] transition-all"
              >
                Masukkan Ke Keranjang
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

function X(props) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
    </svg>
  )
}
