import { useState } from 'react'
import { ChevronLeft, Delete, Wallet, QrCode, CreditCard, CheckCircle2, Sparkles, Banknote, Landmark, Smartphone, ArrowRight, ShieldCheck, Info } from 'lucide-react'

// ─── Payment Provider Logo Components ───────────────────────────────

function LogoQRIS() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl shadow-lg shadow-blue-500/20">
      <QrCode size={24} className="text-white" />
    </div>
  )
}

function LogoShopeePay() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl shadow-lg shadow-orange-500/20">
      <span className="text-white font-black text-xs leading-none">S<span className="text-[10px]">Pay</span></span>
    </div>
  )
}

function LogoOVO() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-600 to-purple-800 rounded-2xl shadow-lg shadow-purple-500/20">
      <span className="text-white font-black text-base tracking-tight">OVO</span>
    </div>
  )
}

function LogoDANA() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-cyan-500 rounded-2xl shadow-lg shadow-blue-400/20">
      <span className="text-white font-black text-xs tracking-tight">DANA</span>
    </div>
  )
}

function LogoGoPay() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl shadow-lg shadow-emerald-500/20">
      <span className="text-white font-black text-xs tracking-tight">Go<span className="font-normal">Pay</span></span>
    </div>
  )
}

function LogoLinkAja() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-red-500 to-red-700 rounded-2xl shadow-lg shadow-red-500/20">
      <span className="text-white font-black text-[10px] leading-tight text-center">Link<br/>Aja</span>
    </div>
  )
}

function LogoBCA() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0057A0] to-[#003B5C] rounded-2xl shadow-lg shadow-blue-900/20">
      <span className="text-white font-black text-xs tracking-wider">BCA</span>
    </div>
  )
}

function LogoMandiri() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#003B5C] to-[#FDB913] rounded-2xl shadow-lg shadow-yellow-500/20">
      <span className="text-white font-black text-[10px] tracking-tight drop-shadow">MDR</span>
    </div>
  )
}

function LogoBNI() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FF6600] to-[#E55B00] rounded-2xl shadow-lg shadow-orange-500/20">
      <span className="text-white font-black text-xs tracking-wider">BNI</span>
    </div>
  )
}

function LogoBRI() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#00529C] to-[#003B5C] rounded-2xl shadow-lg shadow-blue-800/20">
      <span className="text-white font-black text-xs tracking-wider">BRI</span>
    </div>
  )
}

function LogoGeneric() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-400 to-gray-500 rounded-2xl shadow-lg shadow-gray-500/20">
      <CreditCard size={22} className="text-white" />
    </div>
  )
}

// ─── Main Component ─────────────────────────────────────────────────

export default function PaymentMethod({ totalAmount, onBack, onSuccess }) {
  const [activeTab, setActiveTab] = useState('tunai')
  const [receivedAmount, setReceivedAmount] = useState('0')
  const [selectedProvider, setSelectedProvider] = useState(null)

  const received = parseInt(receivedAmount) || 0
  const change = Math.max(0, received - totalAmount)
  const isEnough = received >= totalAmount

  const handlePress = (val) => {
    setReceivedAmount(prev => {
      if (prev === '0') return val !== '0' && val !== '000' ? val : '0'
      if (prev.length < 10) return prev + val
      return prev
    })
  }

  const handleDelete = () => {
    setReceivedAmount(prev => prev.length > 1 ? prev.slice(0, -1) : '0')
  }

  const handleLanjut = () => {
    const method = activeTab === 'tunai' ? 'CASH' : (selectedProvider?.name || 'NON-CASH')
    onSuccess({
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
  }

  const quickAmounts = [10000, 20000, 50000, 100000]

  return (
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />

      {/* Header */}
      <header className="flex items-center gap-3 px-5 py-4 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
        <button onClick={onBack} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-1" aria-label="Back">
          <ChevronLeft size={24} strokeWidth={2.5} className="text-[#001D3D]" />
        </button>
        <div className="flex flex-col">
           <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-1">Transaction Portal</h1>
           <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Select Payment Settlement</p>
        </div>
        <div className="ml-auto">
           <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center text-[#001D3D]">
              <ShieldCheck size={18} />
           </div>
        </div>
      </header>

      {/* Immersive Billing Card */}
      <div className="px-6 mt-6 mb-5">
        <div className="bg-[#ffc300] rounded-[2rem] p-7 text-[#001D3D] shadow-2xl shadow-amber-400/20 relative overflow-hidden group border border-amber-300">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full blur-3xl translate-x-1/2 -translate-y-1/2 group-hover:scale-125 transition-transform duration-1000" />
          <div className="flex items-center gap-2.5 mb-3 opacity-50">
             <Sparkles size={12} className="text-[#001D3D]" />
             <p className="text-[9px] font-black uppercase tracking-[0.4em]">Final Payable Total</p>
          </div>
          <div className="flex items-baseline gap-2 relative z-10">
             <span className="text-xl font-black text-[#001D3D]/30 uppercase">Rp</span>
             <h2 className="text-4xl font-black tracking-tighter animate-in fade-in slide-in-from-left duration-700">
               {totalAmount.toLocaleString('id-ID')}
             </h2>
          </div>
          <div className="mt-6 flex items-center justify-between pt-5 border-t border-[#001D3D]/10 relative z-10">
             <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-[#001D3D] shadow-[0_0_8px_rgba(0,29,61,0.4)]" />
                <span className="text-[9px] font-black uppercase tracking-widest text-[#001D3D]/60">Secure Checkout</span>
             </div>
             <p className="text-[9px] font-black uppercase tracking-widest text-[#001D3D]/40">#TRX-{Date.now().toString().slice(-6)}</p>
          </div>
        </div>
      </div>

      {/* Sophisticated Tabs */}
      <div className="flex mx-6 bg-gray-50 rounded-xl p-1 shrink-0 border border-gray-100 relative z-10">
        {['tunai', 'nontunai'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-3 text-[9px] font-black uppercase tracking-[0.2em] rounded-lg transition-all duration-500 ${
              activeTab === tab
                ? 'bg-[#001D3D] text-white shadow-xl shadow-blue-900/20'
                : 'text-gray-300 hover:text-gray-500'
            }`}
          >
            {tab === 'tunai' ? 'Cash Settlement' : 'Digital Payment'}
          </button>
        ))}
      </div>

      {/* Dynamic Settlement Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar mt-4 relative z-10">
        {activeTab === 'tunai' ? (
          <div className="flex flex-col h-full animate-in fade-in duration-500">
            {/* Amount display area */}
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-4 gap-8">
              {/* Quick Denominations */}
              <div className="flex flex-wrap justify-center gap-2 max-w-md w-full">
                <button
                  onClick={() => setReceivedAmount(totalAmount.toString())}
                  className="flex items-center gap-2 bg-[#001D3D] text-white rounded-lg px-4 py-2.5 active:scale-95 transition-all shadow-xl shadow-blue-900/10 border border-blue-900 group"
                >
                  <Wallet size={14} className="group-hover:rotate-12 transition-transform" />
                  <span className="font-black uppercase tracking-widest text-[9px]">Exact</span>
                </button>
                {quickAmounts.map(amt => (
                  <button
                    key={amt}
                    onClick={() => setReceivedAmount(amt.toString())}
                    className={`rounded-lg px-4 py-2.5 text-[9px] font-black transition-all active:scale-95 border-2 ${
                      received === amt
                        ? 'border-[#001D3D] bg-blue-50 text-[#001D3D] shadow-lg'
                        : 'border-gray-50 bg-white text-gray-400 hover:border-gray-200'
                    }`}
                  >
                    {amt >= 1000 ? `${amt / 1000}K` : amt}
                  </button>
                ))}
              </div>

              {/* Received Diagnostics */}
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-2 bg-gray-50 px-4 py-1.5 rounded-full border border-gray-100">
                   <Banknote size={12} className="text-blue-400" />
                   <p className="text-[10px] font-black uppercase tracking-widest text-gray-300">Amount Received</p>
                </div>
                <h3 className={`text-4xl font-black tracking-tighter transition-all duration-500 ${received > 0 ? 'text-[#001D3D]' : 'text-gray-100'}`}>
                  {received.toLocaleString('id-ID')}
                </h3>
              </div>

              {/* Dynamic Change Indicator */}
              {isEnough && received > 0 && (
                <div className="bg-emerald-50 rounded-[1.5rem] px-8 py-4 text-center border-2 border-emerald-100 shadow-xl shadow-emerald-900/5 animate-in zoom-in-95 duration-500 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-12 h-12 bg-white rounded-full blur-xl opacity-50" />
                  <p className="text-[9px] font-black text-emerald-600 uppercase tracking-[0.3em] mb-1 relative z-10">Balance Change</p>
                  <p className="text-2xl font-black text-emerald-600 relative z-10 tracking-tighter">Rp{change.toLocaleString('id-ID')}</p>
                </div>
              )}
            </div>

            {/* Professional Ergonomic Keypad */}
            <div className="bg-white px-6 pb-12 pt-4 relative z-20">
              <div className="max-w-md mx-auto">
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3].map(n => <NumBtn key={n} label={n} onClick={() => handlePress(String(n))} />)}
                  <NumBtn icon={<Delete size={20} />} onClick={handleDelete} isSecondary rowSpan={2} />
                  {[4, 5, 6].map(n => <NumBtn key={n} label={n} onClick={() => handlePress(String(n))} />)}
                  {[7, 8, 9].map(n => <NumBtn key={n} label={n} onClick={() => handlePress(String(n))} />)}
                  <button
                    onClick={handleLanjut}
                    disabled={!isEnough}
                    className={`row-span-2 rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase transition-all flex flex-col items-center justify-center gap-2 shadow-2xl ${
                      isEnough
                        ? 'bg-[#001D3D] text-white shadow-blue-900/30 hover:scale-[1.02] active:scale-95 group'
                        : 'bg-gray-50 text-gray-200 cursor-not-allowed opacity-50'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${isEnough ? 'bg-white/10 group-hover:rotate-12' : 'bg-gray-100'}`}>
                       <CheckCircle2 size={20} />
                    </div>
                    <span>Confirm</span>
                  </button>
                  <NumBtn label="C" onClick={() => setReceivedAmount('0')} isSecondary />
                  <NumBtn label="0" onClick={() => handlePress('0')} />
                  <NumBtn label="000" onClick={() => handlePress('000')} />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-6 pb-40 space-y-10 max-w-2xl mx-auto animate-in fade-in duration-500">
            <PaySection title="Universal QR Registry" icon={<QrCode size={16} />}>
              <ProviderBtn
                label="Dynamic QRIS"
                logo={<LogoQRIS />}
                selected={selectedProvider?.id === 'qris'}
                badge="ACTIVE"
                onClick={() => setSelectedProvider({ id: 'qris', name: 'QRIS' })}
              />
            </PaySection>

            <PaySection title="E-Wallet Settlement" icon={<Smartphone size={16} />}>
              {[
                { id: 'shopee', name: 'ShopeePay', logo: <LogoShopeePay /> },
                { id: 'ovo', name: 'OVO', logo: <LogoOVO /> },
                { id: 'dana', name: 'DANA', logo: <LogoDANA /> },
                { id: 'gopay', name: 'GoPay', logo: <LogoGoPay /> },
                { id: 'linkaja', name: 'LinkAja', logo: <LogoLinkAja /> },
                { id: 'ewallet_other', name: 'Others', logo: <LogoGeneric /> },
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

            <PaySection title="Financial Institutions" icon={<Landmark size={16} />}>
              {[
                { id: 'bca', name: 'BCA Debit', logo: <LogoBCA /> },
                { id: 'mandiri', name: 'Mandiri', logo: <LogoMandiri /> },
                { id: 'bni', name: 'BNI Credit', logo: <LogoBNI /> },
                { id: 'bri', name: 'BRI Card', logo: <LogoBRI /> },
                { id: 'debit_other', name: 'Other Card', logo: <LogoGeneric /> },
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

      {/* Professional Footer Settlement */}
      {activeTab === 'nontunai' && (
        <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white/90 to-transparent pointer-events-none z-[150]">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <button
              onClick={handleLanjut}
              disabled={!selectedProvider}
              className={`w-full py-5 rounded-2xl font-black text-[11px] uppercase tracking-[0.3em] transition-all flex items-center justify-center gap-3 group shadow-2xl ${
                selectedProvider
                  ? 'bg-[#001D3D] text-white shadow-blue-900/30 hover:scale-[1.02] active:scale-95'
                  : 'bg-gray-100 text-gray-200 cursor-not-allowed'
              }`}
            >
              {selectedProvider ? (
                <>
                   SETTLE VIA {selectedProvider.name.toUpperCase()}
                   <ArrowRight size={20} className="group-hover:translate-x-2 transition-transform duration-500" />
                </>
              ) : (
                <>
                   <Info size={18} />
                   SELECT METHOD
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Global Background Elements */}
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-50/30 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />
    </div>
  )
}

// ─── Sub-components ─────────────────────────────────────────────────

function PaySection({ title, icon, children }) {
  return (
    <section className="relative z-10">
      <div className="flex items-center justify-between mb-6 px-2">
         <div className="flex items-center gap-3">
            <div className="text-blue-400">{icon}</div>
            <h3 className="text-[11px] font-black text-[#001D3D] uppercase tracking-[0.4em]">
              {title}
            </h3>
         </div>
         <div className="h-[1px] flex-1 bg-gray-50 ml-6" />
      </div>
      <div className="grid grid-cols-3 gap-5">{children}</div>
    </section>
  )
}

function NumBtn({ label, icon, onClick, rowSpan = 1, isSecondary = false }) {
  return (
    <button
      onClick={onClick}
      className={`
        h-16 rounded-xl
        flex items-center justify-center
        text-lg font-black
        transition-all active:scale-90 hover:scale-[1.02] border-2 shadow-sm
        ${rowSpan === 2 ? 'row-span-2 h-full' : ''}
        ${isSecondary 
          ? 'bg-gray-50 border-transparent text-gray-300 hover:bg-gray-100' 
          : 'bg-white border-gray-50 text-[#001D3D] hover:border-[#001D3D] shadow-blue-900/5'}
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
      className={`relative rounded-2xl border-2 flex flex-col items-center justify-center gap-3 transition-all duration-500 p-4 aspect-square active:scale-95 group ${
        selected
          ? 'border-[#001D3D] bg-blue-50/50 shadow-2xl shadow-blue-900/10'
          : 'bg-white border-gray-50 hover:border-gray-200 hover:shadow-xl hover:shadow-blue-900/5'
      }`}
    >
      {badge && (
        <span className="absolute -top-2.5 right-3 bg-emerald-400 text-white text-[7px] font-black px-2 py-0.5 rounded-full z-10 shadow-lg shadow-emerald-400/20 tracking-widest animate-pulse">
          {badge}
        </span>
      )}

      {/* Logo Container */}
      <div className="w-12 h-12 shrink-0 group-hover:scale-110 transition-transform duration-500">
        {logo}
      </div>

      <span className={`text-[9px] font-black uppercase tracking-widest text-center leading-none ${selected ? 'text-[#001D3D]' : 'text-gray-400'}`}>
        {label}
      </span>

      {selected && (
        <div className="absolute top-3 left-3 w-5 h-5 bg-[#001D3D] rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/20 animate-in zoom-in-50 duration-500">
          <CheckCircle2 size={12} className="text-white" />
        </div>
      )}
    </button>
  )
}
