import { useState } from 'react'
import { ChevronLeft, Delete, Wallet, QrCode, CreditCard, CheckCircle2 } from 'lucide-react'

// ─── Payment Provider Logo Components ───────────────────────────────
// Styled text logos that match actual brand identities

function LogoQRIS() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl">
      <QrCode size={22} className="text-white" />
    </div>
  )
}

function LogoShopeePay() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-500 to-red-500 rounded-xl">
      <span className="text-white font-black text-[11px] leading-none">S<span className="text-[9px]">Pay</span></span>
    </div>
  )
}

function LogoOVO() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-600 to-purple-800 rounded-xl">
      <span className="text-white font-black text-sm tracking-tight">OVO</span>
    </div>
  )
}

function LogoDANA() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl">
      <span className="text-white font-black text-[11px] tracking-tight">DANA</span>
    </div>
  )
}

function LogoGoPay() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl">
      <span className="text-white font-black text-[11px] tracking-tight">Go<span className="font-normal">Pay</span></span>
    </div>
  )
}

function LogoLinkAja() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-red-500 to-red-700 rounded-xl">
      <span className="text-white font-black text-[9px] leading-tight text-center">Link<br/>Aja</span>
    </div>
  )
}

function LogoBCA() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-800 to-blue-950 rounded-xl">
      <span className="text-white font-black text-[11px] tracking-wider">BCA</span>
    </div>
  )
}

function LogoMandiri() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-700 to-yellow-500 rounded-xl">
      <span className="text-white font-black text-[9px] tracking-tight drop-shadow">MDR</span>
    </div>
  )
}

function LogoBNI() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl">
      <span className="text-white font-black text-[11px] tracking-wider">BNI</span>
    </div>
  )
}

function LogoBRI() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl">
      <span className="text-white font-black text-[11px] tracking-wider">BRI</span>
    </div>
  )
}

function LogoGeneric() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-400 to-gray-500 rounded-xl">
      <CreditCard size={18} className="text-white" />
    </div>
  )
}

// ─── Main Component ─────────────────────────────────────────────────

export default function PaymentMethod({ totalAmount, onBack, onSuccess }) {
  const [activeTab, setActiveTab] = useState('tunai')
  const [receivedAmount, setReceivedAmount] = useState('0')
  const [selectedProvider, setSelectedProvider] = useState(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const received = parseInt(receivedAmount) || 0
  const change = Math.max(0, received - totalAmount)
  const isEnough = received >= totalAmount

  const handlePress = (val) => {
    setReceivedAmount(prev => {
      if (prev === '0') return val !== '0' && val !== '000' ? val : '0'
      return prev + val
    })
  }

  const handleDelete = () => {
    setReceivedAmount(prev => prev.length > 1 ? prev.slice(0, -1) : '0')
  }

  const handleLanjut = () => {
    setShowConfirm(true)
  }

  const handleConfirmPay = async () => {
    setShowConfirm(false)
    setIsProcessing(true)
    const method = activeTab === 'tunai' ? 'CASH' : (selectedProvider?.name || 'NON-CASH')
    
    try {
      await onSuccess({
        orderNo: `TRX-${Date.now()}`,
        method,
        total: totalAmount,
        received: activeTab === 'tunai' ? received : totalAmount,
        change: activeTab === 'tunai' ? change : 0,
        timestamp: new Date().toLocaleString('id-ID', {
          day: '2-digit', month: 'short', year: '2-digit',
          hour: '2-digit', minute: '2-digit'
        })
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const quickAmounts = [10000, 20000, 50000, 100000]

  return (
    <div className="flex flex-col h-full w-full bg-gray-50 text-gray-900 font-sans">
      {/* Header */}
      <header className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-200/60 shrink-0 safe-top">
        <button onClick={onBack} className="p-1.5 hover:bg-gray-100 rounded-full transition-colors -ml-1.5" aria-label="Kembali">
          <ChevronLeft size={22} strokeWidth={2.5} />
        </button>
        <h1 className="font-black text-base tracking-tight">Metode Pembayaran</h1>
      </header>

      {/* Total Bill Card */}
      <div className="mx-4 mt-4 mb-3 bg-gradient-to-br from-[#001D3D] to-[#003566] rounded-2xl px-5 py-4 text-white shadow-lg shadow-blue-900/20">
        <p className="text-[10px] font-bold uppercase tracking-widest text-blue-200/80 mb-0.5">Total Tagihan</p>
        <p className="text-3xl font-black tracking-tight">Rp{totalAmount.toLocaleString('id-ID')}</p>
      </div>

      {/* Tabs */}
      <div className="flex mx-4 bg-gray-200/60 rounded-xl p-1 shrink-0">
        {['tunai', 'nontunai'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${
              activeTab === tab
                ? 'bg-white text-[#001D3D] shadow-sm'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            {tab === 'tunai' ? 'Tunai' : 'Non Tunai'}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar mt-3">
        {activeTab === 'tunai' ? (
          <div className="flex flex-col h-full">
            {/* Amount display area */}
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-4 gap-5">
              {/* Quick Cash Buttons */}
              <div className="flex flex-wrap justify-center gap-2 max-w-md w-full">
                <button
                  onClick={() => setReceivedAmount(totalAmount.toString())}
                  className="flex items-center gap-1.5 bg-[#001D3D] text-white rounded-xl px-4 py-2.5 active:scale-95 transition-all shadow-sm"
                >
                  <Wallet size={14} />
                  <span className="font-black uppercase tracking-wider text-[10px]">Uang Pas</span>
                </button>
                {quickAmounts.map(amt => (
                  <button
                    key={amt}
                    onClick={() => setReceivedAmount(amt.toString())}
                    className={`rounded-xl px-3.5 py-2.5 text-[10px] font-black transition-all active:scale-95 border ${
                      received === amt
                        ? 'border-[#001D3D] bg-blue-50 text-[#001D3D]'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-[#001D3D] hover:text-[#001D3D]'
                    }`}
                  >
                    {amt >= 1000 ? `${amt / 1000}rb` : amt}
                  </button>
                ))}
              </div>

              {/* Received Amount Display */}
              <div className="text-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Uang Diterima</p>
                <p className={`text-4xl font-black tracking-tight transition-colors ${received > 0 ? 'text-gray-900' : 'text-gray-300'}`}>
                  Rp{received.toLocaleString('id-ID')}
                </p>
              </div>

              {/* Change Display */}
              {isEnough && received > 0 && (
                <div className="bg-emerald-50 border border-emerald-200/60 rounded-2xl px-6 py-3.5 text-center">
                  <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-0.5">Kembalian</p>
                  <p className="text-2xl font-black text-emerald-600">Rp{change.toLocaleString('id-ID')}</p>
                </div>
              )}
            </div>

            {/* Numpad - responsive sizing */}
            <div className="bg-white border-t border-gray-200/60 shrink-0">
              <div className="max-w-md mx-auto">
                <div className="grid grid-cols-4">
                  {[1, 2, 3].map(n => <NumBtn key={n} label={n} onClick={() => handlePress(String(n))} />)}
                  <NumBtn icon={<Delete size={20} className="text-gray-400" />} onClick={handleDelete} rowSpan={2} />
                  {[4, 5, 6].map(n => <NumBtn key={n} label={n} onClick={() => handlePress(String(n))} />)}
                  {[7, 8, 9].map(n => <NumBtn key={n} label={n} onClick={() => handlePress(String(n))} />)}
                  <button
                    onClick={handleLanjut}
                    disabled={!isEnough || isProcessing}
                    className={`row-span-2 font-black text-xs sm:text-sm tracking-widest transition-all flex items-center justify-center gap-1.5 rounded-none ${
                      isEnough && !isProcessing
                        ? 'bg-[#001D3D] text-white hover:bg-[#002d5e] active:scale-[0.98]'
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 size={15} />
                    <span>BAYAR</span>
                  </button>
                  <NumBtn label="C" onClick={() => setReceivedAmount('0')} isSpecial />
                  <NumBtn label="0" onClick={() => handlePress('0')} />
                  <NumBtn label="000" onClick={() => handlePress('000')} />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-4 pb-28 space-y-6 max-w-2xl mx-auto">
            <PaySection title="QRIS" icon={<QrCode size={14} />}>
              <ProviderBtn
                label="QRIS"
                logo={<LogoQRIS />}
                selected={selectedProvider?.id === 'qris'}
                badge="NEW"
                onClick={() => setSelectedProvider({ id: 'qris', name: 'QRIS' })}
              />
            </PaySection>

            <PaySection title="E-Wallet" icon={<Wallet size={14} />}>
              {[
                { id: 'shopee', name: 'ShopeePay', logo: <LogoShopeePay /> },
                { id: 'ovo', name: 'OVO', logo: <LogoOVO /> },
                { id: 'dana', name: 'DANA', logo: <LogoDANA /> },
                { id: 'gopay', name: 'GoPay', logo: <LogoGoPay /> },
                { id: 'linkaja', name: 'LinkAja', logo: <LogoLinkAja /> },
                { id: 'ewallet_other', name: 'Lainnya', logo: <LogoGeneric /> },
              ].map(p => (
                <ProviderBtn
                  key={p.id}
                  label={p.name}
                  logo={p.logo}
                  selected={selectedProvider?.id === p.id}
                  onClick={() => setSelectedProvider(p)}
                />
              ))}
            </PaySection>

            <PaySection title="Kartu Debit" icon={<CreditCard size={14} />}>
              {[
                { id: 'bca', name: 'BCA', logo: <LogoBCA /> },
                { id: 'mandiri', name: 'Mandiri', logo: <LogoMandiri /> },
                { id: 'bni', name: 'BNI', logo: <LogoBNI /> },
                { id: 'bri', name: 'BRI', logo: <LogoBRI /> },
                { id: 'debit_other', name: 'Lainnya', logo: <LogoGeneric /> },
              ].map(p => (
                <ProviderBtn
                  key={p.id}
                  label={p.name}
                  logo={p.logo}
                  selected={selectedProvider?.id === p.id}
                  onClick={() => setSelectedProvider(p)}
                />
              ))}
            </PaySection>
          </div>
        )}
      </div>

      {/* Non-tunai Footer */}
      {activeTab === 'nontunai' && (
        <div className="shrink-0 px-4 py-3 bg-white border-t border-gray-200/60 safe-bottom">
          <div className="max-w-2xl mx-auto">
            <button
              onClick={handleLanjut}
              disabled={!selectedProvider || isProcessing}
              className={`w-full flex justify-center items-center gap-2 py-4 rounded-2xl font-black text-sm tracking-wider transition-all active:scale-[0.98] ${
                selectedProvider && !isProcessing
                  ? 'bg-[#001D3D] text-white shadow-lg shadow-blue-900/15'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              {selectedProvider ? `Bayar via ${selectedProvider.name}` : 'Pilih Metode Pembayaran'}
            </button>
          </div>
        </div>
      )}
      {/* Confirmation Modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center px-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in-95 border border-gray-100">
            <div className="p-6 text-center">
              <div className="w-14 h-14 bg-blue-50/80 rounded-full flex items-center justify-center mx-auto mb-4 text-[#001D3D] shadow-sm">
                <CheckCircle2 size={28} />
              </div>
              <h3 className="text-[17px] font-black text-gray-900 mb-2">Pesanan Sudah Sesuai?</h3>
              <p className="text-[13px] text-gray-500 mb-5 leading-relaxed">
                Pastikan tagihan dan uang diterima sudah benar sebelum mengirim data pembayaran.
              </p>
              
              <div className="bg-gray-50/80 rounded-2xl p-4 text-left space-y-3 mb-6 text-sm border border-gray-100/60">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 font-medium">Total Tagihan</span>
                  <span className="font-black text-base text-gray-900">Rp{totalAmount.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 font-medium">Metode</span>
                  <span className="font-bold text-[#001D3D]">{activeTab === 'tunai' ? 'Tunai' : selectedProvider?.name}</span>
                </div>
                {activeTab === 'tunai' && (
                  <div className="flex justify-between items-center text-emerald-600 font-black border-t border-gray-200/60 pt-3 mt-3">
                    <span>Kembalian</span>
                    <span className="text-base">Rp{change.toLocaleString('id-ID')}</span>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setShowConfirm(false)}
                  className="flex-1 py-3.5 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200 active:scale-95 transition-all text-[13px]"
                >
                  Periksa Lagi
                </button>
                <button 
                  onClick={handleConfirmPay}
                  className="flex-1 py-3.5 bg-[#001D3D] text-white font-bold rounded-xl hover:bg-[#002d5e] active:scale-95 transition-all shadow-md shadow-blue-900/20 text-[13px]"
                >
                  Ya, Lanjutkan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Processing Centered Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-900/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white p-6 sm:p-8 rounded-[2rem] flex flex-col items-center gap-5 shadow-2xl animate-in zoom-in-95 border border-gray-100">
            <div className="w-14 h-14 border-4 border-emerald-100 border-t-emerald-600 rounded-full animate-spin"></div>
            <p className="text-gray-900 font-black tracking-tight text-[15px]">Memproses Pembayaran...</p>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Sub-components ─────────────────────────────────────────────────

function PaySection({ title, icon, children }) {
  return (
    <section>
      <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-1.5 px-1">
        {icon} {title}
      </h3>
      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">{children}</div>
    </section>
  )
}

function NumBtn({ label, icon, onClick, rowSpan = 1, isSpecial = false }) {
  return (
    <button
      onClick={onClick}
      className={`
        h-14 sm:h-16
        border-r border-b border-gray-100
        flex items-center justify-center
        font-bold text-lg sm:text-xl
        transition-colors active:bg-blue-50 hover:bg-gray-50 select-none
        ${rowSpan === 2 ? 'row-span-2' : ''}
        ${isSpecial ? 'text-red-400 font-black' : 'text-[#001D3D]'}
      `}
    >
      {icon ?? label}
    </button>
  )
}

function ProviderBtn({ label, logo, badge, selected, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`relative rounded-2xl border-2 flex flex-col items-center justify-center gap-2.5 transition-all p-3 sm:p-4 aspect-square active:scale-95 ${
        selected
          ? 'border-[#001D3D] bg-blue-50/80 shadow-md shadow-blue-900/10'
          : 'bg-white border-gray-100 hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      {badge && (
        <span className="absolute -top-2 -right-1 bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-[7px] font-black px-1.5 py-0.5 rounded-full z-10">
          {badge}
        </span>
      )}

      {/* Logo */}
      <div className="w-10 h-10 sm:w-11 sm:h-11 shrink-0">
        {logo}
      </div>

      <span className={`text-[10px] sm:text-[11px] font-bold leading-tight text-center ${selected ? 'text-[#001D3D]' : 'text-gray-600'}`}>
        {label}
      </span>

      {selected && (
        <div className="absolute top-2 right-2 w-4 h-4 bg-[#001D3D] rounded-full flex items-center justify-center">
          <CheckCircle2 size={10} className="text-white" />
        </div>
      )}
    </button>
  )
}
