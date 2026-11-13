import { useState, useEffect, useRef } from 'react'
import { ChevronLeft, CheckCircle, CheckCircle2, XCircle, User, RefreshCw, Package, Printer, Share2, PlusCircle, CreditCard, Wallet, QrCode, UtensilsCrossed, ShoppingBag, Delete } from 'lucide-react'
import ShareReceiptModal, { ThermalReceipt } from '../components/ShareReceiptModal'
import { createPortal } from 'react-dom'
import { fetchWithAuth, API } from '../utils/api'
import UIModal from '../components/UIModal'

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
  const [modalConfig, setModalConfig] = useState(null)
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
      } else {
        setModalConfig({
          type: 'danger',
          title: 'Gagal Mengubah Status',
          message: 'Server menolak perubahan status pesanan ini.',
          confirmText: 'Tutup',
          onConfirm: () => setModalConfig(null)
        })
      }
    } catch(e) {
      setModalConfig({
        type: 'danger',
        title: 'Kesalahan Jaringan',
        message: 'Tidak dapat menghubungi server untuk memperbarui pesanan.',
        confirmText: 'Tutup',
        onConfirm: () => setModalConfig(null)
      })
    }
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
      <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
        {createPortal(<div className="print-only"><ThermalReceipt transaction={completedOrder} className="print-only"/></div>, document.body)}

        <main className="flex-1 flex flex-col items-center justify-center px-6 text-center no-print">
          <div className="relative mb-10">
            <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center animate-bounce">
              <CheckCircle2 size={48} className="text-green-500"/>
            </div>
            <div className="absolute -top-2 -right-2 w-4 h-4 bg-green-300 rounded-full animate-ping"/>
            <div className="absolute -bottom-1 -left-3 w-3 h-3 bg-green-200 rounded-full animate-ping"/>
          </div>
          <h1 className="text-2xl font-black text-gray-900 mb-8 tracking-tight">Transaksi Sukses!</h1>
          <div className="w-full bg-gray-50 rounded-2xl p-6 space-y-4 shadow-sm border border-gray-100">
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">No. Order</span>
              <span className="text-gray-700 font-black tracking-tight">{completedOrder.orderNo}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Pelanggan</span>
              <span className="text-gray-700 font-black tracking-tight">{completedOrder.customerName}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Metode Pembayaran</span>
              <span className="text-gray-700 font-black tracking-tight">{completedOrder.method}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Nomor Antrian</span>
              <span className="text-xl font-black text-[#001D3D]">#{completedOrder.queueNo || '-'}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Tanggal</span>
              <span className="text-gray-700 font-black tracking-tight">{completedOrder.timestamp}</span>
            </div>
          </div>
        </main>

        <footer className="p-6 bg-white border-t border-gray-100 space-y-3 shrink-0 no-print">
          <div className="grid grid-cols-2 gap-3">
            <button onClick={()=>setShowShareModal(true)} className="flex items-center justify-center gap-2 py-4 border-2 border-gray-900 rounded-xl font-black text-xs uppercase tracking-widest text-gray-900 hover:bg-gray-50 transition-all active:scale-[0.98]">
              <Share2 size={18}/> Bagikan Struk
            </button>
            <button onClick={()=>window.print()} className="flex items-center justify-center gap-2 py-4 border-2 border-gray-900 rounded-xl font-black text-xs uppercase tracking-widest text-gray-900 hover:bg-gray-50 transition-all active:scale-[0.98]">
              <Printer size={18}/> Cetak Struk
            </button>
          </div>
          <button onClick={()=>{setShowSuccess(false);setCompletedOrder(null);fetchOrders()}}
            className="w-full bg-[#001D3D] text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-900/10 active:scale-[0.98] flex items-center justify-center gap-2">
            <PlusCircle size={18}/> Kembali ke Pesanan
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
      <div className="flex flex-col h-full w-full bg-gray-50 text-gray-900 font-sans">
        <header className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-200/60 shrink-0">
          <button onClick={()=>{setShowPayment(false);setReceivedAmount('0');setSelectedProvider(null);setActivePayTab('tunai')}} className="p-1.5 hover:bg-gray-100 rounded-full -ml-1.5"><ChevronLeft size={22} strokeWidth={2.5}/></button>
          <h1 className="font-black text-base tracking-tight">Metode Pembayaran</h1>
        </header>

        <div className="mx-4 mt-4 mb-3 bg-gradient-to-br from-[#001D3D] to-[#003566] rounded-2xl px-5 py-4 text-white shadow-lg shadow-blue-900/20">
          <p className="text-[10px] font-bold uppercase tracking-widest text-blue-200/80 mb-0.5">Total Tagihan</p>
          <p className="text-3xl font-black tracking-tight">Rp{totalAmt.toLocaleString('id-ID')}</p>
          <p className="text-blue-300 text-xs mt-1">{selectedOrder.customerName} · {selectedOrder.orderNo}</p>
        </div>

        <div className="flex mx-4 bg-gray-200/60 rounded-xl p-1 shrink-0">
          {['tunai','nontunai'].map(t=>(
            <button key={t} onClick={()=>setActivePayTab(t)}
              className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${activePayTab===t?'bg-white text-[#001D3D] shadow-sm':'text-gray-400'}`}>
              {t==='tunai'?'Tunai':'Non Tunai'}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar mt-3">
          {activePayTab==='tunai' ? (
            <div className="flex flex-col h-full">
              <div className="flex-1 flex flex-col items-center justify-center px-5 py-4 gap-5">
                <div className="flex flex-wrap justify-center gap-2 max-w-md w-full">
                  <button onClick={()=>setReceivedAmount(totalAmt.toString())} className="flex items-center gap-1.5 bg-[#001D3D] text-white rounded-xl px-4 py-2.5 active:scale-95 shadow-sm">
                    <Wallet size={14}/><span className="font-black uppercase tracking-wider text-[10px]">Uang Pas</span>
                  </button>
                  {quickAmounts.map(a=>(
                    <button key={a} onClick={()=>setReceivedAmount(a.toString())}
                      className={`rounded-xl px-3.5 py-2.5 text-[10px] font-black transition-all active:scale-95 border ${received===a?'border-[#001D3D] bg-blue-50 text-[#001D3D]':'border-gray-200 bg-white text-gray-600'}`}>
                      {a>=1000?`${a/1000}rb`:a}
                    </button>
                  ))}
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Uang Diterima</p>
                  <p className={`text-4xl font-black tracking-tight transition-colors ${received>0?'text-gray-900':'text-gray-300'}`}>Rp{received.toLocaleString('id-ID')}</p>
                </div>
                {isEnough && received>0 && (
                  <div className="bg-emerald-50 border border-emerald-200/60 rounded-2xl px-6 py-3.5 text-center">
                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-0.5">Kembalian</p>
                    <p className="text-2xl font-black text-emerald-600">Rp{change.toLocaleString('id-ID')}</p>
                  </div>
                )}
              </div>
              <div className="bg-white border-t border-gray-200/60 shrink-0">
                <div className="max-w-md mx-auto">
                  <div className="grid grid-cols-4">
                    {[1,2,3].map(n=><NumBtn key={n} label={n} onClick={()=>handlePress(String(n))}/>)}
                    <NumBtn icon={<Delete size={20} className="text-gray-400"/>} onClick={handleDelete} rowSpan={2}/>
                    {[4,5,6].map(n=><NumBtn key={n} label={n} onClick={()=>handlePress(String(n))}/>)}
                    {[7,8,9].map(n=><NumBtn key={n} label={n} onClick={()=>handlePress(String(n))}/>)}
                    <button onClick={handlePayConfirm} disabled={!isEnough}
                      className={`row-span-2 font-black text-xs tracking-widest transition-all flex items-center justify-center gap-1.5 ${isEnough?'bg-[#001D3D] text-white active:scale-[0.98]':'bg-gray-100 text-gray-300 cursor-not-allowed'}`}>
                      <CheckCircle2 size={15}/><span>BAYAR</span>
                    </button>
                    <NumBtn label="C" onClick={()=>setReceivedAmount('0')} isSpecial/>
                    <NumBtn label="0" onClick={()=>handlePress('0')}/>
                    <NumBtn label="000" onClick={()=>handlePress('000')}/>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-4 pb-28 space-y-6 max-w-2xl mx-auto">
              <PaySection title="QRIS" icon={<QrCode size={14}/>}>
                <ProviderBtn label="QRIS" logo={<LogoQRIS/>} selected={selectedProvider?.id==='qris'} badge="NEW" onClick={()=>setSelectedProvider({id:'qris',name:'QRIS'})}/>
              </PaySection>
              <PaySection title="E-Wallet" icon={<Wallet size={14}/>}>
                {[{id:'shopee',name:'ShopeePay',logo:<LogoShopeePay/>},{id:'ovo',name:'OVO',logo:<LogoOVO/>},{id:'dana',name:'DANA',logo:<LogoDANA/>},{id:'gopay',name:'GoPay',logo:<LogoGoPay/>},{id:'linkaja',name:'LinkAja',logo:<LogoLinkAja/>},{id:'ewallet_other',name:'Lainnya',logo:<LogoGeneric/>}].map(p=>
                  <ProviderBtn key={p.id} label={p.name} logo={p.logo} selected={selectedProvider?.id===p.id} onClick={()=>setSelectedProvider(p)}/>
                )}
              </PaySection>
              <PaySection title="Kartu Debit" icon={<CreditCard size={14}/>}>
                {[{id:'bca',name:'BCA',logo:<LogoBCA/>},{id:'mandiri',name:'Mandiri',logo:<LogoMandiri/>},{id:'bni',name:'BNI',logo:<LogoBNI/>},{id:'bri',name:'BRI',logo:<LogoBRI/>},{id:'debit_other',name:'Lainnya',logo:<LogoGeneric/>}].map(p=>
                  <ProviderBtn key={p.id} label={p.name} logo={p.logo} selected={selectedProvider?.id===p.id} onClick={()=>setSelectedProvider(p)}/>
                )}
              </PaySection>
            </div>
          )}
        </div>

        {activePayTab==='nontunai' && (
          <div className="shrink-0 px-4 py-3 bg-white border-t border-gray-200/60">
            <div className="max-w-2xl mx-auto">
              <button onClick={handlePayConfirm} disabled={!selectedProvider}
                className={`w-full py-4 rounded-2xl font-black text-sm tracking-wider transition-all active:scale-[0.98] ${selectedProvider?'bg-[#001D3D] text-white shadow-lg':'bg-gray-100 text-gray-300 cursor-not-allowed'}`}>
                {selectedProvider?`Bayar via ${selectedProvider.name}`:'Pilih Metode Pembayaran'}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── Order Detail ──
  if (selectedOrder) {
    return (
      <div className="flex flex-col h-full w-full bg-gray-50 text-gray-900 font-sans">
        <header className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-200/60 shrink-0">
          <button onClick={()=>setSelectedOrder(null)} className="p-1.5 hover:bg-gray-100 rounded-full -ml-1.5"><ChevronLeft size={22} strokeWidth={2.5}/></button>
          <div className="flex-1 min-w-0">
            <p className="font-black text-sm">{selectedOrder.orderNo}</p>
            <p className="text-[10px] text-gray-400">{fmtD(selectedOrder.createdAt)} · {fmt(selectedOrder.createdAt)}</p>
          </div>
          <StatusBadge status={selectedOrder.status}/>
        </header>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="max-w-2xl mx-auto w-full space-y-4">
            <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center"><User size={18} className="text-blue-500"/></div>
              <div>
                <p className="font-bold text-sm">{selectedOrder.customerName||'Pelanggan'}</p>
                <p className="text-xs text-gray-400 flex items-center gap-1">
                  {selectedOrder.orderType==='Bawa pulang'?<ShoppingBag size={12}/>:<UtensilsCrossed size={12}/>}
                  {selectedOrder.orderType||'Contactless'}
                </p>
              </div>
            </div>
            {selectedOrder.notes && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mb-1">Catatan Pelanggan</p>
                <p className="text-sm text-amber-800 italic">"{selectedOrder.notes}"</p>
              </div>
            )}
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Pesanan</p>
              {(selectedOrder.items||[]).map((it,i)=>(
                <div key={i} className="flex justify-between py-2 text-sm">
                  <span className="text-gray-700">{it.quantity}x {it.menuName}</span>
                  <span className="font-bold">Rp{(it.price*it.quantity).toLocaleString('id-ID')}</span>
                </div>
              ))}
              <div className="border-t border-gray-100 mt-2 pt-3 flex justify-between">
                <span className="font-black">Total</span>
                <span className="font-black text-lg">Rp{selectedOrder.totalAmount.toLocaleString('id-ID')}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="shrink-0 px-5 py-4 bg-white border-t border-gray-200/60 space-y-2.5">
          <div className="max-w-2xl mx-auto w-full space-y-2.5">
            {selectedOrder.status==='pending' && (<>
              <button onClick={()=>updateStatus(selectedOrder.id_transaction,'confirmed')}
                className="w-full py-4 bg-[#001D3D] text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2 active:scale-[0.98]">
                <CheckCircle size={16}/> Konfirmasi Pesanan
              </button>
              <button onClick={()=>updateStatus(selectedOrder.id_transaction,'cancelled')}
                className="w-full py-3 border-2 border-red-200 text-red-500 rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98]">
                <XCircle size={16}/> Tolak Pesanan
              </button>
            </>)}
            {selectedOrder.status==='confirmed' && (
              <button onClick={()=>{setShowPayment(true);setReceivedAmount('0');setSelectedProvider(null);setActivePayTab('tunai')}}
                className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2 active:scale-[0.98]">
                <CreditCard size={16}/> Proses Pembayaran
              </button>
            )}
          </div>
        </div>
        {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
      </div>
    )
  }

  // ── Orders List ──
  return (
    <div className="flex flex-col h-full w-full bg-gray-50 text-gray-900 font-sans">
      {!hideHeader && (
        <header className="flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-200/60 shrink-0">
          <button onClick={onBack} className="p-1.5 hover:bg-gray-100 rounded-full -ml-1.5"><ChevronLeft size={22} strokeWidth={2.5}/></button>
          <h1 className="font-black text-base flex-1">Pesanan Online</h1>
          <button onClick={fetchOrders} className="p-2 text-gray-500 hover:bg-gray-100 rounded-full"><RefreshCw size={18}/></button>
        </header>
      )}

      {hideHeader && (
        <div className="px-5 py-3 bg-white border-b border-gray-100 flex justify-between items-center shrink-0">
           <h2 className="font-bold text-sm text-gray-800">Daftar Pesanan Online</h2>
           <button onClick={fetchOrders} className="p-2 text-gray-500 hover:bg-gray-100 rounded-full flex items-center gap-1.5">
             <span className="text-[10px] font-bold uppercase tracking-wider">Perbarui</span>
             <RefreshCw size={16}/>
           </button>
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-4 pb-6">
        <div className="max-w-4xl mx-auto w-full">
          {loading ? <p className="text-center py-12 text-gray-400 text-sm">Memuat pesanan...</p>
          : orders.length===0 ? (
            <div className="text-center py-12">
              <Package size={48} className="text-gray-200 mx-auto mb-3"/>
              <p className="text-gray-400 text-sm">Belum ada pesanan online</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
              {orders.map(o=>(
                <button key={o.id_transaction} onClick={()=>setSelectedOrder(o)}
                  className="w-full bg-white rounded-xl border border-gray-100 p-4 text-left hover:shadow-md transition-all active:scale-[0.99]">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-black text-base">Rp{o.totalAmount.toLocaleString('id-ID')}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{fmtD(o.createdAt)} · {fmt(o.createdAt)}</p>
                    </div>
                    <StatusBadge status={o.status}/>
                  </div>
                  <div className="flex items-center gap-2 text-gray-500">
                    <User size={14}/><span className="text-sm font-medium">{o.customerName||'Pelanggan'}</span>
                    <span className="text-gray-300 mx-1">·</span>
                    <span className="text-xs text-gray-400">{o.orderNo}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {modalConfig && <UIModal {...modalConfig} isOpen={!!modalConfig} />}
    </div>
  )
}

function StatusBadge({status}) {
  const s={pending:'bg-amber-100 text-amber-700',confirmed:'bg-blue-100 text-blue-700',completed:'bg-emerald-100 text-emerald-700',cancelled:'bg-red-100 text-red-600'}
  const l={pending:'Menunggu',confirmed:'Dikonfirmasi',completed:'Selesai',cancelled:'Dibatalkan'}
  return <span className={`text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider ${s[status]||s.pending}`}>{l[status]||status}</span>
}
function NumBtn({label,icon,onClick,rowSpan=1,isSpecial=false}) {
  return <button onClick={onClick} className={`h-14 sm:h-16 border-r border-b border-gray-100 flex items-center justify-center font-bold text-lg sm:text-xl transition-colors active:bg-blue-50 select-none ${rowSpan===2?'row-span-2':''} ${isSpecial?'text-red-400 font-black':'text-[#001D3D]'}`}>{icon??label}</button>
}
function PaySection({title,icon,children}) {
  return <section><h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-1.5 px-1">{icon} {title}</h3><div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">{children}</div></section>
}
function ProviderBtn({label,logo,badge,selected,onClick}) {
  return <button onClick={onClick} className={`relative rounded-2xl border-2 flex flex-col items-center justify-center gap-2.5 transition-all p-3 sm:p-4 aspect-square active:scale-95 ${selected?'border-[#001D3D] bg-blue-50/80 shadow-md':'bg-white border-gray-100 hover:border-gray-300'}`}>
    {badge&&<span className="absolute -top-2 -right-1 bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-[7px] font-black px-1.5 py-0.5 rounded-full z-10">{badge}</span>}
    <div className="w-10 h-10 sm:w-11 sm:h-11 shrink-0">{logo}</div>
    <span className={`text-[10px] sm:text-[11px] font-bold ${selected?'text-[#001D3D]':'text-gray-600'}`}>{label}</span>
    {selected&&<div className="absolute top-2 right-2 w-4 h-4 bg-[#001D3D] rounded-full flex items-center justify-center"><CheckCircle2 size={10} className="text-white"/></div>}
  </button>
}
