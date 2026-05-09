import { useState, useEffect, useRef } from 'react'
import { ChevronLeft, CheckCircle, CheckCircle2, XCircle, User, RefreshCw, Package, Printer, Share2, PlusCircle, CreditCard, Wallet, QrCode, UtensilsCrossed, ShoppingBag, Delete, Clock, ArrowRight, Store, AlertCircle } from 'lucide-react'
import ShareReceiptModal, { ThermalReceipt } from '../components/ShareReceiptModal'
import { createPortal } from 'react-dom'
import { fetchWithAuth } from '../utils/api'

const API = 'http://localhost:3001'

// ─── Payment logos (same as PaymentMethod.jsx) ───
function LogoQRIS(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl"><QrCode size={22} className="text-white"/></div>}
function LogoShopeePay(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-500 to-red-500 rounded-xl"><span className="text-white font-black text-[11px]">S<span className="text-[9px]">Pay</span></span></div>}
function LogoOVO(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-600 to-purple-800 rounded-xl"><span className="text-white font-black text-sm tracking-tight">OVO</span></div>}
function LogoDANA(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl"><span className="text-white font-black text-[11px]">DANA</span></div>}
function LogoGoPay(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl"><span className="text-white font-black text-[11px]">Go<span className="font-normal">Pay</span></span></div>}
function LogoLinkAja(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-red-500 to-red-700 rounded-xl"><span className="text-white font-black text-[9px] leading-tight text-center">Link<br/>Aja</span></div>}
function LogoBCA(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-800 to-blue-950 rounded-xl"><span className="text-white font-black text-[11px] tracking-wider">BCA</span></div>}
function LogoMandiri(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-700 to-yellow-500 rounded-xl"><span className="text-white font-black text-[9px] drop-shadow">MDR</span></div>}
function LogoBNI(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl"><span className="text-white font-black text-[11px] tracking-wider">BNI</span></div>}
function LogoBRI(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl"><span className="text-white font-black text-[11px] tracking-wider">BRI</span></div>}
function LogoGeneric(){return<div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-400 to-gray-500 rounded-xl"><CreditCard size={18} className="text-white"/></div>}

export default function OnlineOrders({ onBack, hideHeader = false }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [showPayment, setShowPayment] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [completedOrder, setCompletedOrder] = useState(null)
  const [activePayTab, setActivePayTab] = useState('tunai')
  const [receivedAmount, setReceivedAmount] = useState('0')
  const [selectedProvider, setSelectedProvider] = useState(null)
  const [showShareModal, setShowShareModal] = useState(false)
  const pollRef = useRef(null)

  useEffect(() => {
    fetchOrders()
    pollRef.current = setInterval(fetchOrders, 8000)
    return () => clearInterval(pollRef.current)
  }, [])

  const fetchOrders = async () => {
    try {
      const res = await fetchWithAuth('/api/online-orders/pending')
      if (res.ok) setOrders(await res.json())
    } catch(e) {} finally { setLoading(false) }
  }

  const updateStatus = async (id, status, paymentType) => {
    try {
      const body = { status }
      if (paymentType) body.paymentType = paymentType
      const res = await fetchWithAuth(`/api/transactions/${id}/status`, {
        method:'PUT', body: JSON.stringify(body)
      })
      if (res.ok) {
        const data = await res.json()
        if (status === 'completed') {
          setCompletedOrder({...data, method: paymentType, received: data.totalAmount, change: 0,
            total: data.totalAmount,
            timestamp: new Date().toLocaleString('id-ID',{day:'2-digit',month:'short',year:'2-digit',hour:'2-digit',minute:'2-digit'})
          })
          setShowPayment(false); setSelectedOrder(null); setShowSuccess(true)
        } else {
          fetchOrders(); setSelectedOrder(null)
        }
      }
    } catch(e) { alert('Gagal mengubah status') }
  }

  const fmt = d => new Date(d).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})
  const fmtD = d => new Date(d).toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'2-digit'})

  const received = parseInt(receivedAmount)||0
  const totalAmt = selectedOrder?.totalAmount||0
  const change = Math.max(0, received - totalAmt)
  const isEnough = received >= totalAmt

  const handlePress = v => setReceivedAmount(p => p==='0' ? (v!=='0'&&v!=='000'?v:'0') : p+v)
  const handleDelete = () => setReceivedAmount(p => p.length>1?p.slice(0,-1):'0')

  const handlePayConfirm = () => {
    const method = activePayTab==='tunai' ? 'CASH' : (selectedProvider?.name||'NON-CASH')
    updateStatus(selectedOrder.id_transaction, 'completed', method)
  }

  // ── Success view (same as TransactionSuccess) ──
  if (showSuccess && completedOrder) {
    return (
      <div className="flex flex-col h-full w-full bg-[#001D3D] text-white font-sans relative overflow-hidden">
        {/* Immersive Background Decorations */}
        <div className="absolute top-[-10%] right-[-10%] w-[400px] h-[400px] bg-emerald-500/10 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[300px] h-[300px] bg-blue-500/10 rounded-full blur-[80px]" />

        {createPortal(<div className="print-only"><ThermalReceipt transaction={completedOrder} className="print-only"/></div>, document.body)}

        <main className="flex-1 flex flex-col items-center justify-center px-8 text-center no-print relative z-10 animate-in fade-in zoom-in-95 duration-700">
          <div className="relative mb-12">
            <div className="w-28 h-28 bg-emerald-500 rounded-[2.5rem] flex items-center justify-center shadow-[0_20px_50px_rgba(16,185,129,0.3)] animate-in bounce-in duration-1000">
              <CheckCircle2 size={56} className="text-white" strokeWidth={2.5} />
            </div>
          </div>
          
          <div className="space-y-2 mb-10">
             <h1 className="text-4xl font-black tracking-tighter leading-none">Order Online<br/>Selesai!</h1>
             <p className="text-emerald-400/80 text-[10px] font-black uppercase tracking-[0.4em]">Transaction Completed</p>
          </div>

          <div className="w-full max-w-sm bg-white/5 backdrop-blur-3xl rounded-[3rem] p-8 border border-white/10 shadow-2xl space-y-6">
             <div className="flex justify-between items-end border-b border-white/5 pb-6">
                <div className="text-left">
                   <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.3em] mb-1">Nomor Antrian</p>
                   <h2 className="text-4xl font-black tracking-tighter text-emerald-400">#{completedOrder.queueNo || '-'}</h2>
                </div>
                <div className="text-right">
                   <p className="text-[10px] font-black text-white uppercase tracking-widest leading-none bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 mb-2">Rp{completedOrder.totalAmount?.toLocaleString('id-ID') || '-'}</p>
                   <p className="text-[8px] font-black text-white/20 uppercase tracking-widest">Total Transaksi</p>
                </div>
             </div>
             
             <div className="space-y-4 pt-2 text-left">
                <InfoRow label="No. Order" value={completedOrder.orderNo} />
                <InfoRow label="Pelanggan" value={completedOrder.customerName} />
                <InfoRow label="Metode" value={completedOrder.method} />
                <InfoRow label="Waktu" value={completedOrder.timestamp} />
             </div>
          </div>
        </main>

        <footer className="p-8 bg-white/5 backdrop-blur-2xl border-t border-white/10 space-y-4 shrink-0 no-print relative z-20">
          <div className="grid grid-cols-2 gap-4">
            <button onClick={()=>setShowShareModal(true)} className="flex items-center justify-center gap-3 py-5 bg-white/10 hover:bg-white/20 border border-white/10 rounded-[1.5rem] font-black text-[10px] uppercase tracking-widest text-white transition-all active:scale-[0.95] group">
              <Share2 size={18} className="text-blue-300 group-hover:scale-110 transition-transform"/> BAGIKAN
            </button>
            <button onClick={()=>window.print()} className="flex items-center justify-center gap-3 py-5 bg-white/10 hover:bg-white/20 border border-white/10 rounded-[1.5rem] font-black text-[10px] uppercase tracking-widest text-white transition-all active:scale-[0.95] group">
              <Printer size={18} className="text-emerald-300 group-hover:scale-110 transition-transform"/> CETAK
            </button>
          </div>
          <button onClick={()=>{setShowSuccess(false);setCompletedOrder(null);fetchOrders()}}
            className="w-full bg-white text-[#001D3D] py-5 rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] shadow-2xl transition-all active:scale-[0.97] hover:bg-blue-50 flex items-center justify-center gap-3 group">
            <PlusCircle size={20} className="group-hover:rotate-90 transition-transform duration-500"/> KEMBALI KE DAFTAR
          </button>
        </footer>

        {showShareModal && <ShareReceiptModal transaction={completedOrder} onClose={()=>setShowShareModal(false)}/>}
      </div>
    )
  }

  // ── Payment (same as PaymentMethod.jsx) ──
  if (showPayment && selectedOrder) {
    const quickAmounts = [10000,20000,50000,100000]
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
        {/* Background Decor */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={()=>{setShowPayment(false);setReceivedAmount('0');setSelectedProvider(null);setActivePayTab('tunai')}} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5}/>
          </button>
          <div className="flex flex-col">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Metode Pembayaran</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Digital Order Settlement</p>
          </div>
        </header>

        <div className="p-6 space-y-6 flex-1 overflow-y-auto no-scrollbar relative z-10 pb-40">
           <div className="bg-gradient-to-br from-[#001D3D] to-[#003566] rounded-[2.5rem] p-8 text-white shadow-xl shadow-blue-900/20 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2" />
              <div className="relative z-10">
                 <p className="text-[10px] font-black text-blue-200 uppercase tracking-[0.3em] mb-3">Total Tagihan Online</p>
                 <h2 className="text-4xl font-black tracking-tighter">Rp{totalAmt.toLocaleString('id-ID')}</h2>
                 <p className="text-blue-300/60 text-[10px] font-black uppercase tracking-widest mt-4 flex items-center gap-2">
                    <User size={10} /> {selectedOrder.customerName} · {selectedOrder.orderNo}
                 </p>
              </div>
           </div>

           <div className="flex bg-gray-100 p-1 rounded-2xl border border-gray-200">
             {['tunai','nontunai'].map(t=>(
               <button key={t} onClick={()=>setActivePayTab(t)}
                 className={`flex-1 py-3.5 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${activePayTab===t?'bg-white text-[#001D3D] shadow-sm':'text-gray-400'}`}>
                 {t==='tunai'?'Tunai':'Non Tunai'}
               </button>
             ))}
           </div>

           <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
             {activePayTab==='tunai' ? (
               <div className="space-y-8">
                 <div className="flex flex-col items-center py-6">
                    <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.3em] mb-4">Nominal Diterima</p>
                    <div className="text-5xl font-black tracking-tighter text-[#001D3D] flex items-center gap-2">
                       <span className="text-2xl text-gray-300">Rp</span>
                       {received.toLocaleString('id-ID')}
                    </div>
                 </div>

                 {isEnough && received > 0 && (
                   <div className="bg-emerald-50 rounded-[2rem] p-6 border border-emerald-100 flex flex-col items-center shadow-lg shadow-emerald-500/10">
                      <p className="text-[9px] font-black text-emerald-400 uppercase tracking-[0.3em] mb-2">Kembalian</p>
                      <p className="text-3xl font-black text-emerald-600 tracking-tight">Rp{change.toLocaleString('id-ID')}</p>
                   </div>
                 )}

                 <div className="grid grid-cols-2 gap-3">
                    <button onClick={()=>setReceivedAmount(totalAmt.toString())} className="flex items-center justify-center gap-3 py-4 bg-[#001D3D] text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-black active:scale-95 transition-all shadow-xl shadow-blue-900/10">
                       <Wallet size={16} /> Uang Pas
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                       {quickAmounts.slice(0,2).map(a=>(
                         <button key={a} onClick={()=>setReceivedAmount(a.toString())} className="py-4 bg-gray-50 text-gray-500 border border-gray-100 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-blue-50 hover:text-[#001D3D] active:scale-95 transition-all">
                            {a/1000}k
                         </button>
                       ))}
                    </div>
                 </div>
               </div>
             ) : (
               <div className="space-y-8 pb-20">
                 <PaySection title="QRIS Standard" icon={<QrCode size={14}/>}>
                   <ProviderBtn label="QRIS" logo={<LogoQRIS/>} selected={selectedProvider?.id==='qris'} badge="AUTO" onClick={()=>setSelectedProvider({id:'qris',name:'QRIS'})}/>
                 </PaySection>
                 <PaySection title="E-Wallet" icon={<Wallet size={14}/>}>
                   {[{id:'shopee',name:'ShopeePay',logo:<LogoShopeePay/>},{id:'ovo',name:'OVO',logo:<LogoOVO/>},{id:'dana',name:'DANA',logo:<LogoDANA/>},{id:'gopay',name:'GoPay',logo:<LogoGoPay/>},{id:'linkaja',name:'LinkAja',logo:<LogoLinkAja/>},{id:'ewallet_other',name:'Lainnya',logo:<LogoGeneric/>}].map(p=>
                     <ProviderBtn key={p.id} label={p.name} logo={p.logo} selected={selectedProvider?.id===p.id} onClick={()=>setSelectedProvider(p)}/>
                   )}
                 </PaySection>
                 <PaySection title="Card Payment" icon={<CreditCard size={14}/>}>
                   {[{id:'bca',name:'BCA',logo:<LogoBCA/>},{id:'mandiri',name:'Mandiri',logo:<LogoMandiri/>},{id:'bni',name:'BNI',logo:<LogoBNI/>},{id:'bri',name:'BRI',logo:<LogoBRI/>},{id:'debit_other',name:'Lainnya',logo:<LogoGeneric/>}].map(p=>
                     <ProviderBtn key={p.id} label={p.name} logo={p.logo} selected={selectedProvider?.id===p.id} onClick={()=>setSelectedProvider(p)}/>
                   )}
                 </PaySection>
               </div>
             )}
           </div>
        </div>

        {/* Action Button Bar */}
        <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white to-transparent pointer-events-none z-[150]">
           <div className="max-w-md mx-auto pointer-events-auto">
              {activePayTab === 'tunai' ? (
                <div className="bg-[#001D3D] rounded-[2.5rem] shadow-2xl p-2 grid grid-cols-4 text-white overflow-hidden">
                   <div className="col-span-3 grid grid-cols-3">
                      {[1,2,3,4,5,6,7,8,9,0].map(n => (
                        <button key={n} onClick={()=>handlePress(String(n))} className="py-4 text-sm font-black hover:bg-white/10 rounded-xl transition-all">{n}</button>
                      ))}
                      <button onClick={()=>handlePress('000')} className="py-4 text-[10px] font-black hover:bg-white/10 rounded-xl transition-all">000</button>
                      <button onClick={handleDelete} className="py-4 flex items-center justify-center hover:bg-white/10 rounded-xl transition-all text-rose-400"><Delete size={18}/></button>
                   </div>
                   <button onClick={handlePayConfirm} disabled={!isEnough} className={`col-span-1 flex flex-col items-center justify-center gap-2 rounded-[2rem] transition-all ${isEnough ? 'bg-emerald-500 text-[#001D3D] shadow-lg shadow-emerald-500/20 active:scale-[0.95]' : 'bg-white/5 text-white/20'}`}>
                      <CheckCircle2 size={24} />
                      <span className="text-[8px] font-black uppercase tracking-widest">PROSES</span>
                   </button>
                </div>
              ) : (
                <button onClick={handlePayConfirm} disabled={!selectedProvider} className={`w-full py-6 rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 ${selectedProvider ? 'bg-[#001D3D] text-white shadow-2xl shadow-blue-900/30 active:scale-[0.97]' : 'bg-gray-100 text-gray-300'}`}>
                   {selectedProvider ? (
                     <>
                        <span>KONFIRMASI {selectedProvider.name}</span>
                        <ArrowRight size={18} />
                     </>
                   ) : 'PILIH METODE BAYAR'}
                </button>
              )}
           </div>
        </div>
      </div>
    )
  }

  // ── Order Detail ──
  if (selectedOrder) {
    return (
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
        {/* Background Decor */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={()=>setSelectedOrder(null)} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5}/>
          </button>
          <div className="flex flex-col flex-1 min-w-0">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5 truncate">{selectedOrder.orderNo}</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">{fmtD(selectedOrder.createdAt)} · {fmt(selectedOrder.createdAt)}</p>
          </div>
          <StatusBadge status={selectedOrder.status}/>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-6 relative z-10 pb-40">
           <div className="bg-white rounded-[2rem] border border-gray-100 p-8 shadow-sm flex items-center gap-4">
              <div className="w-16 h-16 bg-blue-50 rounded-[1.5rem] flex items-center justify-center text-[#001D3D]">
                 <User size={28} />
              </div>
              <div className="flex-1 min-w-0">
                 <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest mb-1">Identitas Pemesan</p>
                 <h3 className="font-black text-xl text-gray-900 truncate">{selectedOrder.customerName||'Umum/Guest'}</h3>
                 <div className="flex items-center gap-3 mt-2">
                    <span className="flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-lg text-[9px] font-black uppercase text-gray-400">
                       {selectedOrder.orderType==='Bawa pulang'?<ShoppingBag size={10}/>:<UtensilsCrossed size={10}/>}
                       {selectedOrder.orderType||'Takeaway'}
                    </span>
                 </div>
              </div>
           </div>

           {selectedOrder.notes && (
             <div className="bg-amber-50/50 rounded-[2rem] p-8 border border-amber-100 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-20 h-20 bg-amber-100/50 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2" />
                <div className="relative z-10">
                   <div className="flex items-center gap-2 mb-3">
                      <AlertCircle size={14} className="text-amber-500" />
                      <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Catatan Tambahan</span>
                   </div>
                   <p className="text-sm font-bold text-amber-800 italic leading-relaxed group-hover:scale-[1.02] transition-transform">"{selectedOrder.notes}"</p>
                </div>
             </div>
           )}

           <div className="bg-[#001D3D] rounded-[2.5rem] p-8 text-white shadow-xl shadow-blue-900/20 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2" />
              <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest mb-6 flex items-center gap-2">
                 <Package size={12} /> Rincian Belanja
              </p>
              <div className="space-y-4 relative z-10">
                 {(selectedOrder.items||[]).map((it,i)=>(
                   <div key={i} className="flex justify-between items-start group">
                     <div className="flex flex-col">
                        <span className="font-bold text-sm text-blue-50">{it.menuName}</span>
                        <span className="text-[10px] font-black text-blue-300/50 uppercase tracking-widest mt-0.5">{it.quantity} Unit x Rp{it.price.toLocaleString('id-ID')}</span>
                     </div>
                     <span className="font-black text-sm text-emerald-400">Rp{(it.price*it.quantity).toLocaleString('id-ID')}</span>
                   </div>
                 ))}
              </div>
              <div className="mt-8 pt-8 border-t border-white/5 flex justify-between items-center">
                 <span className="text-sm font-black text-blue-200/50 uppercase tracking-widest">Total Tagihan</span>
                 <span className="text-2xl font-black tracking-tighter text-white">Rp{selectedOrder.totalAmount.toLocaleString('id-ID')}</span>
              </div>
           </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white to-transparent pointer-events-none z-[150]">
           <div className="max-w-md mx-auto pointer-events-auto space-y-3">
              {selectedOrder.status==='pending' && (<>
                <button onClick={()=>updateStatus(selectedOrder.id_transaction,'confirmed')}
                  className="w-full py-5 bg-[#001D3D] text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-3 shadow-2xl shadow-blue-900/30 active:scale-[0.97] transition-all">
                  <CheckCircle2 size={20}/> KONFIRMASI PESANAN
                </button>
                <button onClick={()=>updateStatus(selectedOrder.id_transaction,'cancelled')}
                  className="w-full py-4 bg-white text-rose-500 rounded-[1.5rem] font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 border border-rose-100 hover:bg-rose-50 active:scale-[0.98] transition-all">
                  <XCircle size={16}/> TOLAK PESANAN
                </button>
              </>)}
              {selectedOrder.status==='confirmed' && (
                <button onClick={()=>{setShowPayment(true);setReceivedAmount('0');setSelectedProvider(null);setActivePayTab('tunai')}}
                  className="w-full py-6 bg-emerald-500 text-[#001D3D] rounded-[2.5rem] font-black text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-3 shadow-2xl shadow-emerald-500/30 active:scale-[0.97] transition-all">
                  <CreditCard size={20}/> PROSES PEMBAYARAN
                </button>
              )}
           </div>
        </div>
      </div>
    )
  }

  // ── Orders List ──
  return (
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

      {!hideHeader && (
        <header className="flex items-center gap-3 px-6 py-5 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
          <button onClick={onBack} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-2">
            <ChevronLeft size={24} strokeWidth={2.5}/>
          </button>
          <div className="flex flex-col flex-1 min-w-0">
             <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-0.5">Toko Online</h1>
             <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">Manajemen Pesanan Digital</p>
          </div>
          <button onClick={fetchOrders} className="w-10 h-10 flex items-center justify-center bg-[#001D3D] text-white rounded-xl shadow-lg shadow-blue-900/20 active:rotate-180 transition-all duration-700">
             <RefreshCw size={18}/>
          </button>
        </header>
      )}

      {hideHeader && (
        <div className="px-6 py-4 bg-white/50 backdrop-blur-sm border-b border-gray-100 flex justify-between items-center shrink-0">
           <div className="flex flex-col">
              <h2 className="font-black text-xs text-[#001D3D] uppercase tracking-widest">Digital Hub</h2>
              <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest">Real-time Orders</p>
           </div>
           <button onClick={fetchOrders} className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-full border border-gray-100 group">
             <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Update</span>
             <RefreshCw size={12} className="text-[#001D3D] group-active:rotate-180 transition-transform duration-500"/>
           </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto no-scrollbar px-6 relative z-10">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 opacity-50">
             <div className="w-12 h-12 border-4 border-gray-100 border-t-[#001D3D] rounded-full animate-spin mb-6" />
             <p className="text-[10px] font-black uppercase tracking-widest">Syncing Orders...</p>
          </div>
        ) : orders.length===0 ? (
          <div className="py-24 text-center">
            <div className="w-24 h-24 bg-gray-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-6">
               <Package size={42} className="text-gray-200"/>
            </div>
            <h3 className="font-black text-gray-400 text-sm uppercase tracking-widest">Antrian Bersih</h3>
            <p className="text-[10px] text-gray-300 font-bold mt-1">Belum ada pesanan online baru</p>
          </div>
        ) : (
          <div className="space-y-4 mt-6 mb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {orders.map(o=>(
              <button key={o.id_transaction} onClick={()=>setSelectedOrder(o)}
                className="w-full bg-white rounded-[2rem] border border-gray-100 p-6 text-left hover:shadow-2xl hover:border-[#001D3D] transition-all active:scale-[0.98] group relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 rounded-full blur-xl -translate-y-1/2 translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
                
                <div className="flex items-start justify-between mb-4 relative z-10">
                  <div className="space-y-1">
                    <p className="text-[9px] font-black text-gray-300 uppercase tracking-[0.2em]">{o.orderNo}</p>
                    <h4 className="font-black text-2xl text-[#001D3D] tracking-tighter">Rp{o.totalAmount.toLocaleString('id-ID')}</h4>
                  </div>
                  <StatusBadge status={o.status}/>
                </div>
                
                <div className="flex items-center justify-between pt-4 border-t border-gray-50 relative z-10">
                   <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-300 group-hover:bg-blue-50 group-hover:text-[#001D3D] transition-all">
                         <User size={18}/>
                      </div>
                      <div className="flex flex-col">
                         <span className="text-xs font-black text-gray-900">{o.customerName||'Pelanggan'}</span>
                         <span className="text-[9px] font-black text-gray-300 uppercase tracking-widest">{o.orderType||'Online Order'}</span>
                      </div>
                   </div>
                   <div className="flex flex-col items-end">
                      <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">{fmtD(o.createdAt)}</span>
                      <span className="text-[10px] font-black text-[#001D3D] tracking-widest mt-0.5">{fmt(o.createdAt)}</span>
                   </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function StatusBadge({status}) {
  const s={pending:'bg-amber-50 text-amber-500 border-amber-100',confirmed:'bg-blue-50 text-blue-500 border-blue-100',completed:'bg-emerald-50 text-emerald-500 border-emerald-100',cancelled:'bg-rose-50 text-rose-500 border-rose-100'}
  const l={pending:'Antri',confirmed:'Proses',completed:'Lunas',cancelled:'Batal'}
  return <span className={`text-[9px] font-black px-3 py-1.5 rounded-xl uppercase tracking-widest border ${s[status]||s.pending}`}>{l[status]||status}</span>
}

function InfoRow({ label, value }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-white/5 last:border-0">
       <span className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em]">{label}</span>
       <span className="text-xs font-black text-white">{value}</span>
    </div>
  )
}

function ProviderBtn({label,logo,badge,selected,onClick}) {
  return <button onClick={onClick} className={`relative rounded-[2rem] border-2 flex flex-col items-center justify-center gap-3 transition-all p-4 aspect-square active:scale-95 ${selected?'border-[#001D3D] bg-blue-50 shadow-xl shadow-blue-900/10':'bg-white border-gray-100 hover:border-gray-200'}`}>
    {badge&&<span className="absolute -top-2 -right-1 bg-emerald-500 text-[#001D3D] text-[7px] font-black px-2 py-1 rounded-full z-10 shadow-lg shadow-emerald-500/20">{badge}</span>}
    <div className="w-12 h-12 shrink-0 group-hover:scale-110 transition-transform">{logo}</div>
    <span className={`text-[10px] font-black uppercase tracking-widest ${selected?'text-[#001D3D]':'text-gray-400'}`}>{label}</span>
    {selected&&<div className="absolute top-3 right-3 w-5 h-5 bg-[#001D3D] rounded-full flex items-center justify-center"><CheckCircle2 size={12} className="text-white"/></div>}
  </button>
}

function PaySection({title,icon,children}) {
  return <section><h3 className="text-[10px] font-black text-gray-300 uppercase tracking-[0.3em] mb-4 flex items-center gap-2 px-1">{icon} {title}</h3><div className="grid grid-cols-3 gap-4">{children}</div></section>
}
