import { useState, useEffect, useRef } from 'react'
import { ShoppingCart, Plus, Minus, Trash2, Send, ArrowLeft, CheckCircle, Clock, Package, Download, User, Phone, Mail, MapPin, UtensilsCrossed, ShoppingBag, MessageSquare, Search, LayoutGrid, List, X, ArrowUpDown, ChevronDown, RefreshCw } from 'lucide-react'

import { API } from '../utils/api';
// ─── Canvas receipt generator (same as cashier) ───
function drawOnlineReceipt(order, customer) {
  const W = 600, PAD = 40, LINE_H = 28
  const DASH = '- - - - - - - - - - - - - - - - - - - - -'
  const items = order.items || []
  let lines = 5 + 5 + items.length * 2 + 1 + 3 + 3
  const H = PAD * 2 + lines * LINE_H + 40
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H)
  let y = PAD
  const center = (t, fs, b=false) => { ctx.font = `${b?'bold ':''}${fs}px 'Courier New',monospace`; ctx.fillStyle='#222'; ctx.textAlign='center'; ctx.fillText(t,W/2,y); y+=LINE_H }
  const row = (l,r,fs=16,b=false) => { ctx.font=`${b?'bold ':''}${fs}px 'Courier New',monospace`; ctx.fillStyle='#333'; ctx.textAlign='left'; ctx.fillText(l,PAD,y); ctx.textAlign='right'; ctx.fillText(r,W-PAD,y); y+=LINE_H }
  const dash = () => { ctx.font='14px "Courier New",monospace'; ctx.fillStyle='#aaa'; ctx.textAlign='center'; ctx.fillText(DASH,W/2,y); y+=LINE_H }
  center('SOTO BENING AMBARAWA',22,true); center('Jl. Jenderal Sudirman No. 123',14); center('0812-3456-7890',14); y+=8; dash()
  row('No. Order', order.orderNo||'-', 16); row('Pelanggan', customer?.name||order.customerName||'-', 16); row('Tipe', order.orderType||'-', 16)
  row('Pembayaran', order.paymentType==='pending'?'-':order.paymentType, 16); row('Tanggal', new Date(order.createdAt).toLocaleString('id-ID'), 14); dash()
  items.forEach(it => { ctx.font='bold 17px "Courier New",monospace'; ctx.fillStyle='#111'; ctx.textAlign='left'; ctx.fillText(it.menuName||it.name,PAD,y); y+=LINE_H; row(`${it.quantity} x ${it.price.toLocaleString('id-ID')}`,(it.quantity*it.price).toLocaleString('id-ID'),16) })
  dash(); row('TOTAL','Rp'+order.totalAmount.toLocaleString('id-ID'),20,true); y+=8
  ctx.font='italic 16px "Courier New",monospace'; ctx.fillStyle='#888'; ctx.textAlign='center'; ctx.fillText('Terima Kasih!',W/2,y); y+=LINE_H+4
  ctx.font='bold 12px "Courier New",monospace'; ctx.fillStyle='#aaa'; ctx.fillText('POWERED BY POST.',W/2,y)
  return canvas
}

const SORT_OPTS = [{id:'default',label:'Default'},{id:'name_asc',label:'Nama A–Z'},{id:'name_desc',label:'Nama Z–A'},{id:'price_asc',label:'Harga Terendah'},{id:'price_desc',label:'Harga Tertinggi'}]

export default function OnlineStore() {
  const [menus, setMenus] = useState([])
  const [categories, setCategories] = useState([])
  const [cart, setCart] = useState([])
  const [loading, setLoading] = useState(true)
  const [step, setStep] = useState(() => { const s = sessionStorage.getItem('sba_customer'); return s ? 'menu' : 'register' })
  const [orderResult, setOrderResult] = useState(null)
  const [activeCategory, setActiveCategory] = useState(null)
  const [orderType, setOrderType] = useState('Makan di tempat')
  const [orderNotes, setOrderNotes] = useState('')
  const [selectedVariantMenu, setSelectedVariantMenu] = useState(null)
  const [customer, setCustomer] = useState(() => { try { return JSON.parse(sessionStorage.getItem('sba_customer')) || {name:'',phone:'',email:'',address:''} } catch(e) { return {name:'',phone:'',email:'',address:''} } })
  const [viewMode, setViewMode] = useState('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [sortBy, setSortBy] = useState('default')
  const [isSortOpen, setIsSortOpen] = useState(false)
  const pollRef = useRef(null)
  const catScrollRef = useRef(null)

  useEffect(() => { fetchMenu() }, [])

  useEffect(() => {
    if (orderResult?.orderNo) {
      pollRef.current = setInterval(async () => {
        try {
          const r = await fetch(`${API}/api/online-order/${orderResult.orderNo}`)
          if (r.ok) setOrderResult(await r.json())
        } catch(e) {}
      }, 5000)
      return () => clearInterval(pollRef.current)
    }
  }, [orderResult?.orderNo])

  const fetchMenu = async () => {
    setLoading(true)
    try {
      const [mR, cR] = await Promise.all([fetch(`${API}/api/menus`), fetch(`${API}/api/categories`)])
      if (mR.ok) setMenus(await mR.json())
      if (cR.ok) setCategories(await cR.json())
    } catch(e) {} finally { setLoading(false) }
  }

  const addToCart = (m, selectedVariant = null) => {
    let vars = m.variants;
    if (typeof vars === 'string') {
      try { vars = JSON.parse(vars); } catch { vars = []; }
    }
    const hasVars = Boolean(m.hasVariants || (Array.isArray(vars) && vars.length > 0)) && Array.isArray(vars) && vars.length > 0;

    if (!selectedVariant && hasVars) {
      setSelectedVariantMenu({ ...m, variants: vars });
      return;
    }
    const isVariant = !!selectedVariant;
    const cartItemId = isVariant
      ? `${m.id_menu}_${selectedVariant.id || selectedVariant.name}`
      : m.id_menu;
    const itemName = isVariant ? `${m.name} (${selectedVariant.name})` : m.name;
    const itemPrice = isVariant ? (selectedVariant.price || selectedVariant.priceDineIn || m.price) : m.price;

    const ex = cart.find(i => (i.cartItemId || i.id_menu) === cartItemId);
    if (ex) {
      setCart(cart.map(i => (i.cartItemId || i.id_menu) === cartItemId ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      setCart([...cart, {
        ...m,
        cartItemId,
        id_menu: m.id_menu,
        name: itemName,
        variantName: isVariant ? selectedVariant.name : null,
        price: itemPrice,
        quantity: 1
      }]);
    }
  }

  const updateQty = (cartItemId, d) => {
    setCart(cart.map(i => {
      const id = i.cartItemId || i.id_menu;
      if (id === cartItemId) {
        return { ...i, quantity: Math.max(1, i.quantity + d) };
      }
      return i;
    }));
  }

  const removeItem = (cartItemId) => setCart(cart.filter(i => (i.cartItemId || i.id_menu) !== cartItemId))
  const cartTotal = cart.reduce((s,i) => s+i.price*i.quantity, 0)
  const cartCount = cart.reduce((s,i) => s+i.quantity, 0)

  const handleDownloadReceipt = () => {
    try {
      const canvas = drawOnlineReceipt(orderResult, customer)
      canvas.toBlob(blob => {
        if (!blob) return alert('Gagal membuat struk')
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = `struk-${orderResult.orderNo||'order'}.png`
        document.body.appendChild(a); a.click(); document.body.removeChild(a)
        URL.revokeObjectURL(url)
      }, 'image/png')
    } catch(e) { alert('Gagal mengunduh struk') }
  }

  const handlePlaceOrder = async () => {
    if (cart.length===0) return
    try {
      const res = await fetch(`${API}/api/online-order`, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ customerName:customer.name, customerPhone:customer.phone, customerEmail:customer.email, customerAddress:customer.address, orderType, orderNotes, items: cart.map(i=>({name:i.name,price:i.price,quantity:i.quantity})) })
      })
      if (res.ok) { setOrderResult(await res.json()); setCart([]); setStep('success') }
      else alert('Gagal membuat pesanan')
    } catch(e) { alert('Kesalahan jaringan') }
  }

  // ── Register ──
  if (step==='register') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#001D3D] to-[#003566] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl">
          <div className="text-center mb-6">
            <h1 className="text-xl font-black text-[#001D3D] mb-1">Soto Bening Ambarawa</h1>
            <p className="text-sm text-gray-400">Isi data Anda untuk melanjutkan pemesanan</p>
          </div>
          <div className="space-y-3">
            <Field icon={<User size={16}/>} label="Nama Lengkap *" value={customer.name} onChange={v=>setCustomer(c=>({...c,name:v}))} placeholder="Nama Anda"/>
            <Field icon={<Phone size={16}/>} label="No. HP *" value={customer.phone} onChange={v=>setCustomer(c=>({...c,phone:v}))} placeholder="08xxxx" type="tel"/>
            <Field icon={<Mail size={16}/>} label="Email" value={customer.email} onChange={v=>setCustomer(c=>({...c,email:v}))} placeholder="email@contoh.com" type="email"/>
            <Field icon={<MapPin size={16}/>} label="Alamat" value={customer.address} onChange={v=>setCustomer(c=>({...c,address:v}))} placeholder="Alamat (opsional)"/>
          </div>
          <button onClick={()=>{if(!customer.name.trim()||!customer.phone.trim()) return alert('Nama dan No. HP wajib diisi'); sessionStorage.setItem('sba_customer',JSON.stringify(customer)); setStep('menu')}}
            className="w-full mt-6 py-4 bg-[#001D3D] text-white rounded-2xl font-black text-sm tracking-wider active:scale-[0.98] transition-all">
            MULAI PESAN
          </button>
        </div>
      </div>
    )
  }

  // ── Success / Tracking ──
  if (step==='success') {
    const st = orderResult?.status
    return (
      <div className="min-h-screen bg-gray-50 overflow-y-auto">
        <div className="max-w-md mx-auto p-4 pt-8 pb-20">
          <div className="bg-white rounded-3xl p-6 shadow-xl text-center mb-4">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${st==='completed'?'bg-emerald-100':st==='cancelled'?'bg-red-100':'bg-amber-100'}`}>
              {st==='completed'?<CheckCircle size={32} className="text-emerald-500"/>:<Clock size={32} className={st==='cancelled'?'text-red-500':'text-amber-500'}/>}
            </div>
            <h2 className="text-xl font-black mb-1">{st==='completed'?'Pesanan Selesai!':st==='confirmed'?'Pesanan Dikonfirmasi':st==='cancelled'?'Pesanan Dibatalkan':'Menunggu Konfirmasi'}</h2>
            <p className="text-gray-400 text-sm">{st==='completed'?'Terima kasih! Selamat menikmati.':st==='cancelled'?'Maaf, pesanan Anda dibatalkan.':'Pesanan sedang diproses kasir.'}</p>
            {st!=='completed' && st!=='cancelled' && (
              <button onClick={async()=>{try{const r=await fetch(`${API}/api/online-order/${orderResult.orderNo}`);if(r.ok)setOrderResult(await r.json())}catch(e){}}} className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 bg-gray-100 rounded-full text-xs font-bold text-gray-600 active:scale-95 transition-all">
                <RefreshCw size={13}/> Refresh Status
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-gray-400">No. Order</span><span className="font-black">{orderResult?.orderNo}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Pelanggan</span><span className="font-bold">{customer.name}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Tipe</span><span className="font-bold">{orderType}</span></div>
            {orderResult?.paymentType && orderResult.paymentType!=='pending' && (
              <div className="flex justify-between"><span className="text-gray-400">Pembayaran</span><span className="font-bold">{orderResult.paymentType}</span></div>
            )}
            <div className="flex justify-between items-center"><span className="text-gray-400">Nomor Antrian</span><span className="text-xl font-black text-[#001D3D]">#{orderResult?.queueNo || '-'}</span></div>
            <div className="flex justify-between items-center"><span className="text-gray-400">Status</span><StatusBadge status={st}/></div>
            {orderResult?.notes && (
              <div className="pt-2 border-t border-gray-50">
                <span className="text-gray-400 block mb-1">Catatan:</span>
                <p className="text-gray-800 font-medium italic bg-gray-50 p-2 rounded-lg leading-relaxed">"{orderResult.notes}"</p>
              </div>
            )}
            <div className="border-t border-dashed border-gray-200 pt-3 space-y-2">
              {(orderResult?.items||[]).map((it,i)=>(
                <div key={i} className="flex justify-between"><span className="text-gray-600">{it.quantity}x {it.menuName}</span><span className="font-bold">Rp{(it.price*it.quantity).toLocaleString('id-ID')}</span></div>
              ))}
            </div>
            <div className="border-t border-dashed border-gray-200 pt-3 flex justify-between font-black text-base">
              <span>TOTAL</span><span>Rp{orderResult?.totalAmount?.toLocaleString('id-ID')}</span>
            </div>
          </div>

          {st==='completed' && (
            <button onClick={handleDownloadReceipt} className="w-full mt-4 py-3.5 bg-[#001D3D] text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all">
              <Download size={16}/> Simpan Struk
            </button>
          )}
          <button onClick={()=>{setStep('menu');setOrderResult(null);setOrderNotes('')}}
            className="w-full mt-2 py-3 text-sm text-[#001D3D] font-bold text-center active:scale-95 transition-all">Pesan Lagi</button>
        </div>
      </div>
    )
  }

  // ── Cart ──
  if (step==='cart') {
    return (
      <div className="flex flex-col h-screen bg-gray-50">
        <header className="sticky top-0 z-10 flex items-center gap-3 px-5 py-3.5 bg-white border-b border-gray-200/60 shrink-0">
          <button onClick={()=>setStep('menu')} className="p-1.5 hover:bg-gray-100 rounded-full -ml-1.5"><ArrowLeft size={22} strokeWidth={2.5}/></button>
          <h1 className="font-black text-base">Keranjang</h1>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          <div>
            <p className="text-xs font-bold text-gray-500 mb-2">Tipe Pesanan</p>
            <div className="flex gap-2">
              {['Makan di tempat','Bawa pulang'].map(t=>(
                <button key={t} onClick={()=>setOrderType(t)}
                  className={`flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 border-2 transition-all active:scale-95 ${orderType===t?'border-[#001D3D] bg-blue-50 text-[#001D3D]':'border-gray-200 text-gray-500'}`}>
                  {t==='Makan di tempat'?<UtensilsCrossed size={16}/>:<ShoppingBag size={16}/>} {t}
                </button>
              ))}
            </div>
          </div>
          {cart.map(item => {
            const itemId = item.cartItemId || item.id_menu;
            return (
              <div key={itemId} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm">{item.name}</p>
                  {item.variantName && (
                    <span className="inline-block text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-bold mt-0.5">
                      Varian: {item.variantName}
                    </span>
                  )}
                  <p className="text-sm font-black text-[#001D3D] mt-0.5">Rp{item.price.toLocaleString('id-ID')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={()=>updateQty(itemId,-1)} className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center active:scale-90"><Minus size={14}/></button>
                  <span className="w-6 text-center font-black text-sm">{item.quantity}</span>
                  <button onClick={()=>updateQty(itemId,1)} className="w-8 h-8 bg-[#001D3D] text-white rounded-lg flex items-center justify-center active:scale-90"><Plus size={14}/></button>
                </div>
                <button onClick={()=>removeItem(itemId)} className="p-1.5 text-red-400"><Trash2 size={16}/></button>
              </div>
            );
          })}
          {/* Notes */}
          <div>
            <label className="text-xs font-bold text-gray-500 mb-1 flex items-center gap-1.5"><MessageSquare size={14}/> Catatan Pesanan</label>
            <textarea value={orderNotes} onChange={e=>setOrderNotes(e.target.value)} rows={3} placeholder="Contoh: tidak pakai bawang, ekstra pedas..."
              className="w-full mt-1 bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#001D3D] transition-all resize-none"/>
          </div>
        </div>
        {cart.length>0 && (
          <div className="shrink-0 px-4 py-4 bg-white border-t border-gray-200/60">
            <div className="flex justify-between mb-3 px-1"><span className="font-bold text-gray-600">Total</span><span className="text-xl font-black">Rp{cartTotal.toLocaleString('id-ID')}</span></div>
            <button onClick={handlePlaceOrder} className="w-full py-4 bg-[#001D3D] text-white rounded-2xl font-black text-sm tracking-wider flex items-center justify-center gap-2 active:scale-[0.98] shadow-lg">
              <Send size={16}/> Kirim Pesanan ke Kasir
            </button>
            <p className="text-[10px] text-gray-400 text-center mt-2">Pembayaran dilakukan di kasir</p>
          </div>
        )}
      </div>
    )
  }

  // ── Menu (matching KatalogList pattern) ──
  const catFiltered = activeCategory===null ? menus : menus.filter(m => m.id_category===activeCategory)
  const searchFiltered = catFiltered.filter(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()))
  const sorted = [...searchFiltered].sort((a,b) => {
    switch(sortBy) {
      case 'name_asc': return a.name.localeCompare(b.name)
      case 'name_desc': return b.name.localeCompare(a.name)
      case 'price_asc': return a.price - b.price
      case 'price_desc': return b.price - a.price
      default: return (b.id_menu||0) - (a.id_menu||0)
    }
  })
  const activeSortLabel = SORT_OPTS.find(o=>o.id===sortBy)?.label||'Default'

  return (
    <div className="flex flex-col h-screen bg-white">
      {/* Header */}
      <header className="bg-gradient-to-br from-[#001D3D] to-[#003566] text-white px-5 py-4 shrink-0">
        <p className="text-blue-200 text-[10px] uppercase tracking-widest font-bold">Pesan Online</p>
        <h1 className="text-lg font-black tracking-tight">Soto Bening Ambarawa</h1>
        <p className="text-blue-300/70 text-xs mt-0.5">Halo, {customer.name} 👋</p>
      </header>

      {/* Toolbar - matching KatalogList */}
      <div className="shrink-0 bg-white z-20 border-b border-gray-100">
        {isSearchOpen ? (
          <div className="flex items-center px-4 py-3">
            <Search size={18} className="text-gray-400 mr-3 shrink-0"/>
            <input autoFocus type="text" placeholder="Cari produk..." value={searchQuery} onChange={e=>setSearchQuery(e.target.value)}
              className="flex-1 text-sm outline-none placeholder-gray-300 font-medium"/>
            <button onClick={()=>{setIsSearchOpen(false);setSearchQuery('')}} className="ml-2 p-1 hover:bg-gray-100 rounded-full"><X size={18} className="text-gray-400"/></button>
          </div>
        ) : (
          <div className="flex items-center justify-between px-4 py-3 gap-3">
            <div className="relative">
              <button onClick={()=>setIsSortOpen(p=>!p)} className="flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-[#001D3D]">
                <ArrowUpDown size={14}/><span className="hidden sm:inline">{activeSortLabel}</span><ChevronDown size={13} className={`transition-transform ${isSortOpen?'rotate-180':''}`}/>
              </button>
              {isSortOpen && (<>
                <div className="fixed inset-0 z-40" onClick={()=>setIsSortOpen(false)}/>
                <div className="absolute left-0 top-full mt-1 bg-white border border-gray-100 rounded-xl shadow-2xl z-50 w-48 overflow-hidden">
                  {SORT_OPTS.map(o=>(
                    <button key={o.id} onClick={e=>{e.stopPropagation();setSortBy(o.id);setIsSortOpen(false)}}
                      className={`w-full text-left px-4 py-3 text-xs font-bold transition-colors ${sortBy===o.id?'bg-[#001D3D] text-white':'text-gray-600 hover:bg-gray-50'}`}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </>)}
            </div>
            <div className="flex items-center gap-2 text-gray-500">
              <button onClick={()=>setIsSearchOpen(true)} className="p-1.5 hover:bg-gray-100 rounded-lg"><Search size={18}/></button>
              <button onClick={()=>setViewMode(v=>v==='list'?'grid':'list')} className="p-1.5 hover:bg-gray-100 rounded-lg">
                {viewMode==='list'?<LayoutGrid size={18}/>:<List size={18}/>}
              </button>
            </div>
          </div>
        )}

        {/* Category pills */}
        <div ref={catScrollRef} className="flex flex-nowrap gap-2 px-4 pb-2.5 overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing">
          <button onClick={()=>setActiveCategory(null)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all whitespace-nowrap ${activeCategory===null?'bg-[#001D3D] border-[#001D3D] text-white':'bg-white border-gray-200 text-gray-500'}`}>
            Semua
          </button>
          {categories.map(c=>(
            <button key={c.id_category} onClick={()=>setActiveCategory(activeCategory===c.id_category?null:c.id_category)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all whitespace-nowrap ${activeCategory===c.id_category?'bg-[#001D3D] border-[#001D3D] text-white':'bg-white border-gray-200 text-gray-500'}`}>
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Product list/grid - scrollable */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-24 bg-gray-50/30">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 opacity-40">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-900 mb-4"/>
            <span className="text-sm text-gray-400 font-bold">Memuat menu...</span>
          </div>
        ) : sorted.length===0 ? (
          <div className="flex flex-col items-center justify-center py-20 opacity-40">
            <span className="text-4xl mb-4">📦</span>
            <p className="text-xs font-bold uppercase tracking-widest">Tidak ada produk</p>
          </div>
        ) : viewMode==='grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
            {sorted.map(m => {
              const inCart = cart.find(i=>i.id_menu===m.id_menu)
              return (
                <div key={m.id_menu} className="bg-white border border-gray-100 rounded-xl overflow-hidden shadow-sm">
                  <div className="aspect-square bg-gray-50 flex items-center justify-center" onClick={()=>addToCart(m)}>
                    {m.image ? <img src={m.image} className="w-full h-full object-cover"/> : <span className="text-2xl font-bold text-gray-200">{m.name[0]}</span>}
                  </div>
                  <div className="p-2.5">
                    <p className="font-bold text-[11px] truncate mb-0.5">{m.name}</p>
                    <p className="text-[9px] text-gray-400 font-bold uppercase">{m.categoryName||'Lainnya'}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <p className="font-bold text-[11px] text-[#001D3D]">Rp{m.price.toLocaleString('id-ID')}</p>
                      {inCart ? (
                        <div className="flex items-center gap-1">
                          <button onClick={()=>updateQty(m.id_menu,-1)} className="w-6 h-6 bg-gray-100 rounded flex items-center justify-center active:scale-90"><Minus size={10}/></button>
                          <span className="text-[10px] font-black w-4 text-center">{inCart.quantity}</span>
                          <button onClick={()=>updateQty(m.id_menu,1)} className="w-6 h-6 bg-[#001D3D] text-white rounded flex items-center justify-center active:scale-90"><Plus size={10}/></button>
                        </div>
                      ) : (
                        <button onClick={()=>addToCart(m)} className="w-7 h-7 bg-[#001D3D] text-white rounded-lg flex items-center justify-center active:scale-90"><Plus size={14}/></button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="space-y-0.5">
            {sorted.map(m => {
              const inCart = cart.find(i=>i.id_menu===m.id_menu)
              return (
                <div key={m.id_menu} className="flex items-center py-3 border-b border-gray-50">
                  <div onClick={()=>addToCart(m)} className="flex-1 flex items-center gap-3 cursor-pointer">
                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                      {m.image ? <img src={m.image} className="w-full h-full object-cover"/> : <span className="text-xs font-bold text-gray-400">{m.name[0]}</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-gray-800 truncate">{m.name}</p>
                      <p className="text-[10px] text-gray-400 font-bold uppercase">{m.categoryName||'Lainnya'}</p>
                    </div>
                    <p className="font-bold text-sm text-gray-700">Rp{m.price.toLocaleString('id-ID')}</p>
                  </div>
                  {inCart && (
                    <div className="flex items-center gap-1.5 ml-2">
                      <button onClick={()=>updateQty(m.id_menu,-1)} className="w-7 h-7 bg-gray-100 rounded-lg flex items-center justify-center active:scale-90"><Minus size={12}/></button>
                      <span className="text-xs font-black w-4 text-center">{inCart.quantity}</span>
                      <button onClick={()=>updateQty(m.id_menu,1)} className="w-7 h-7 bg-[#001D3D] text-white rounded-lg flex items-center justify-center active:scale-90"><Plus size={12}/></button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Variant Selection Modal */}
      {selectedVariantMenu && (
        <div 
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => setSelectedVariantMenu(null)}
        >
          <div 
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 shrink-0">
              <h2 className="font-black text-lg text-gray-900">{selectedVariantMenu.name}</h2>
              <button onClick={() => setSelectedVariantMenu(null)} className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-gray-400 font-medium">Pilih varian menu:</p>
            <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-gray-100">
              {(Array.isArray(selectedVariantMenu.variants) ? selectedVariantMenu.variants : []).map((v) => {
                const varPrice = orderType === 'Bawa pulang'
                  ? (v.priceTakeaway || v.price)
                  : (v.priceDineIn || v.price);
                return (
                  <button
                    key={v.id || v.name}
                    onClick={() => {
                      addToCart(selectedVariantMenu, v);
                      setSelectedVariantMenu(null);
                    }}
                    className="w-full flex items-center justify-between py-3.5 hover:bg-blue-50/50 px-2 rounded-xl transition-all text-left group"
                  >
                    <div>
                      <p className="font-bold text-sm text-gray-900 group-hover:text-[#001D3D]">{v.name}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {v.stock !== null && v.stock !== undefined && v.stock !== '' ? `${v.stock} Stok` : 'Tersedia'}
                      </p>
                    </div>
                    <span className="font-black text-sm text-[#001D3D]">
                      Rp{Number(varPrice).toLocaleString('id-ID')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Field({icon,label,value,onChange,placeholder,type='text'}) {
  return (
    <div>
      <label className="text-xs font-bold text-gray-500 mb-1 flex items-center gap-1.5">{icon}{label}</label>
      <input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}
        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#001D3D] transition-all mt-1"/>
    </div>
  )
}
function StatusBadge({status}) {
  const s={pending:'bg-amber-100 text-amber-700',confirmed:'bg-blue-100 text-blue-700',completed:'bg-emerald-100 text-emerald-700',cancelled:'bg-red-100 text-red-600'}
  const l={pending:'Menunggu',confirmed:'Dikonfirmasi',completed:'Selesai',cancelled:'Dibatalkan'}
  return <span className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider ${s[status]||s.pending}`}>{l[status]||status}</span>
}
