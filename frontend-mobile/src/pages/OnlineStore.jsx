import { useState, useEffect, useRef } from 'react'
import { 
  ShoppingCart, Plus, Minus, Trash2, Send, ArrowLeft, CheckCircle, Clock, 
  Package, Download, User, Phone, Mail, MapPin, UtensilsCrossed, ShoppingBag, 
  MessageSquare, Search, LayoutGrid, List, X, ArrowUpDown, ChevronDown, 
  RefreshCw, ChevronRight, Check, AlertCircle, ChefHat, Sparkles, ReceiptText
} from 'lucide-react'
import { API } from '../utils/api'
import ShareReceiptModal from '../components/ShareReceiptModal'

// ─── Canvas receipt generator (thermal receipt matching POS) ───
function drawOnlineReceipt(order, customer) {
  const W = 600, PAD = 40, LINE_H = 28
  const DASH = '- - - - - - - - - - - - - - - - - - - - -'
  const items = order.items || []
  let lines = 5 + 6 + items.length * 2 + 1 + 3 + 3
  const H = PAD * 2 + lines * LINE_H + 40
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H)
  let y = PAD
  const center = (t, fs, b=false) => { 
    ctx.font = `${b?'bold ':''}${fs}px 'Courier New',monospace`
    ctx.fillStyle='#111827'; ctx.textAlign='center'; ctx.fillText(t,W/2,y); y+=LINE_H 
  }
  const row = (l,r,fs=16,b=false) => { 
    ctx.font=`${b?'bold ':''}${fs}px 'Courier New',monospace`
    ctx.fillStyle='#1f2937'; ctx.textAlign='left'; ctx.fillText(l,PAD,y); ctx.textAlign='right'; ctx.fillText(r,W-PAD,y); y+=LINE_H 
  }
  const dash = () => { 
    ctx.font='14px "Courier New",monospace'; ctx.fillStyle='#9ca3af'; ctx.textAlign='center'; ctx.fillText(DASH,W/2,y); y+=LINE_H 
  }

  center('SOTO BENING AMBARAWA', 22, true)
  center('Pemesanan Mandiri Pelanggan (Self-Order)', 13)
  center('Jl. Jenderal Sudirman No. 123', 13)
  y+=8; dash()
  row('No. Order', order.orderNo || '-', 16, true)
  row('Antrean Dapur', '#' + (order.queueNo || '-'), 18, true)
  row('Meja', customer?.table || 'Meja 04', 16, true)
  row('Pelanggan', customer?.name || order.customerName || 'Pelanggan', 16)
  row('Tipe Pesanan', order.orderType || 'Makan di tempat', 16)
  row('Waktu', new Date(order.createdAt || Date.now()).toLocaleString('id-ID'), 14)
  dash()
  items.forEach(it => { 
    ctx.font='bold 17px "Courier New",monospace'; ctx.fillStyle='#111'; ctx.textAlign='left'
    ctx.fillText(it.menuName || it.name, PAD, y); y+=LINE_H
    row(`  ${it.quantity} x Rp${(it.price || 0).toLocaleString('id-ID')}`, `Rp${((it.quantity || 1) * (it.price || 0)).toLocaleString('id-ID')}`, 15) 
  })
  dash()
  row('TOTAL TAGIHAN', 'Rp' + (order.totalAmount || 0).toLocaleString('id-ID'), 20, true)
  y+=8
  center('Terima Kasih Atas Kunjungan Anda!', 15, true)
  center('Silakan lakukan pembayaran di kasir', 13)
  center('POWERED BY SOTO AMBARAWA POS SYSTEM', 11)
  return canvas
}

const SORT_OPTIONS = [
  { id: 'default',    label: 'Urutan Terbaru' },
  { id: 'name_asc',  label: 'Nama A–Z' },
  { id: 'name_desc', label: 'Nama Z–A' },
  { id: 'price_asc', label: 'Harga Terendah' },
  { id: 'price_desc',label: 'Harga Tertinggi' },
  { id: 'stock_desc',label: 'Stok Terbanyak' }
]

const getMenuVariants = (menu) => {
  if (!menu) return []
  let v = menu.variants
  if (typeof v === 'string') {
    try { v = JSON.parse(v) } catch { v = [] }
  }
  return Array.isArray(v) ? v : []
}

export default function OnlineStore() {
  const [menus, setMenus] = useState([])
  const [categories, setCategories] = useState([])
  const [cart, setCart] = useState([])
  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  // Read URL query parameter for table e.g. #/order?table=04
  const getTableFromHash = () => {
    try {
      const h = window.location.hash || ''
      const m = h.match(/[?&]table=([^&]+)/i)
      if (m) {
        const val = decodeURIComponent(m[1])
        return val.toLowerCase().startsWith('meja') ? val : `Meja ${val}`
      }
    } catch(e) {}
    return 'Meja 04'
  }

  // Customer state persisted in sessionStorage (Private, no public CRM leakage)
  const [customer, setCustomer] = useState(() => {
    try {
      const s = sessionStorage.getItem('sba_customer')
      if (s) {
        const parsed = JSON.parse(s)
        return {
          name: parsed.name || '',
          phone: parsed.phone || '',
          email: parsed.email || '',
          address: parsed.address || '',
          table: parsed.table || getTableFromHash(),
          notes: parsed.notes || ''
        }
      }
    } catch(e) {}
    return { name: '', phone: '', email: '', address: '', table: getTableFromHash(), notes: '' }
  })

  // Navigation step: 'register' -> 'menu' -> 'cart' -> 'success'
  const [step, setStep] = useState(() => {
    const s = sessionStorage.getItem('sba_customer')
    return (s && JSON.parse(s)?.name) ? 'menu' : 'register'
  })

  const [orderResult, setOrderResult] = useState(null)
  const [orderHistory, setOrderHistory] = useState(() => {
    try {
      const saved = sessionStorage.getItem('sba_order_history')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [showHistoryModal, setShowHistoryModal] = useState(false)
  const [receiptTarget, setReceiptTarget] = useState(null)
  const [selectedCategoryId, setSelectedCategoryId] = useState(null)
  const [orderType, setOrderType] = useState('Makan di tempat')
  const [orderNotes, setOrderNotes] = useState('')
  const [selectedVariantMenu, setSelectedVariantMenu] = useState(null)
  const [variantOrderType, setVariantOrderType] = useState('dinein')
  const [viewMode, setViewMode] = useState('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [sortBy, setSortBy] = useState('default')
  const [isSortOpen, setIsSortOpen] = useState(false)
  const [showReceiptModal, setShowReceiptModal] = useState(false)
  const pollRef = useRef(null)

  useEffect(() => {
    fetchMenu()
  }, [])

  const saveOrderToHistory = (orderObj) => {
    if (!orderObj?.orderNo) return
    setOrderHistory(prev => {
      const filtered = prev.filter(o => o.orderNo !== orderObj.orderNo)
      const next = [orderObj, ...filtered].slice(0, 20)
      try { sessionStorage.setItem('sba_order_history', JSON.stringify(next)) } catch {}
      return next
    })
  }

  const refreshOrderHistory = async () => {
    if (orderHistory.length === 0) return
    try {
      const updatedList = await Promise.all(
        orderHistory.map(async (o) => {
          try {
            const r = await fetch(`${API}/api/online-order/${o.orderNo}`)
            if (r.ok) return await r.json()
          } catch {}
          return o
        })
      )
      setOrderHistory(updatedList)
      try { sessionStorage.setItem('sba_order_history', JSON.stringify(updatedList)) } catch {}
    } catch {}
  }

  // Auto-polling when order is placed
  useEffect(() => {
    if (orderResult?.orderNo) {
      pollRef.current = setInterval(async () => {
        try {
          const r = await fetch(`${API}/api/online-order/${orderResult.orderNo}`)
          if (r.ok) {
            const updated = await r.json()
            setOrderResult(updated)
            saveOrderToHistory(updated)
          }
        } catch(e) {}
      }, 4000)
      return () => clearInterval(pollRef.current)
    }
  }, [orderResult?.orderNo])

  const fetchMenu = async () => {
    setLoading(true)
    try {
      const [mR, cR] = await Promise.all([
        fetch(`${API}/api/menus`),
        fetch(`${API}/api/categories`)
      ])
      if (mR.ok) setMenus(await mR.json())
      if (cR.ok) setCategories(await cR.json())
    } catch(e) {
      console.error("Gagal memuat menu:", e)
    } finally {
      setLoading(false)
    }
  }

  const handleRegisterSubmit = async () => {
    if (!customer.name.trim()) {
      alert('Mohon isi nama Anda terlebih dahulu!')
      return
    }
    if (!customer.table.trim()) {
      alert('Mohon tentukan nomor meja Anda!')
      return
    }

    // Save locally in session
    sessionStorage.setItem('sba_customer', JSON.stringify(customer))

    // Silently register/upsert customer to CRM database in background (protects customer privacy)
    try {
      fetch(`${API}/api/public/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: customer.name.trim(),
          phone: customer.phone ? customer.phone.trim() : null,
          email: customer.email ? customer.email.trim() : null,
          address: customer.address ? customer.address.trim() : customer.table,
          notes: `Self-Order Meja (${customer.table})`
        })
      }).catch(() => {})
    } catch (e) {}

    setStep('menu')
  }

  // ── Cart Operations
  const addToCart = (m, selectedVariant = null, typeOverride = null) => {
    const vars = getMenuVariants(m)
    const hasVars = vars.length > 0

    if (!selectedVariant && hasVars) {
      setSelectedVariantMenu({ ...m, variants: vars })
      return
    }

    const isVariant = !!selectedVariant
    const cartItemId = isVariant
      ? `${m.id_menu}_${selectedVariant.id || selectedVariant.name}`
      : m.id_menu
    const itemName = isVariant ? `${m.name} (${selectedVariant.name})` : m.name

    const activeType = typeOverride || (orderType === 'Bawa pulang' ? 'takeaway' : 'dinein')
    let itemPrice = m.priceDineIn || m.price || 0
    if (isVariant) {
      itemPrice = activeType === 'takeaway' 
        ? (selectedVariant.priceTakeaway || selectedVariant.price) 
        : (selectedVariant.priceDineIn || selectedVariant.price)
    }

    const ex = cart.find(i => (i.cartItemId || i.id_menu) === cartItemId)
    if (ex) {
      setCart(cart.map(i => (i.cartItemId || i.id_menu) === cartItemId ? { ...i, quantity: i.quantity + 1 } : i))
    } else {
      setCart([...cart, {
        ...m,
        cartItemId,
        id_menu: m.id_menu,
        name: itemName,
        variantName: isVariant ? selectedVariant.name : null,
        price: Number(itemPrice),
        quantity: 1,
        notes: ''
      }])
    }
  }

  const updateQty = (cartItemId, d) => {
    setCart(cart.map(i => {
      const id = i.cartItemId || i.id_menu
      if (id === cartItemId) {
        return { ...i, quantity: Math.max(1, i.quantity + d) }
      }
      return i
    }))
  }

  const updateItemNotes = (cartItemId, notes) => {
    setCart(cart.map(i => {
      const id = i.cartItemId || i.id_menu
      if (id === cartItemId) {
        return { ...i, notes }
      }
      return i
    }))
  }

  const removeItem = (cartItemId) => setCart(cart.filter(i => (i.cartItemId || i.id_menu) !== cartItemId))
  const cartTotal = cart.reduce((s, i) => s + (i.price * i.quantity), 0)
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0)

  const handleDownloadReceipt = () => {
    try {
      const canvas = drawOnlineReceipt(orderResult, customer)
      canvas.toBlob(blob => {
        if (!blob) return alert('Gagal membuat struk gambar')
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `struk-${orderResult.orderNo || 'sotoambarawa'}.png`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      }, 'image/png')
    } catch(e) {
      alert('Gagal mengunduh struk digital')
    }
  }

  const handlePlaceOrder = async () => {
    if (cart.length === 0) {
      alert('Keranjang belanja Anda masih kosong!')
      return
    }
    if (!customer.name.trim()) {
      alert('Harap isi nama pelanggan terlebih dahulu!')
      setStep('register')
      return
    }

    setIsSubmitting(true)
    setErrorMessage('')

    const cleanNotes = orderNotes.trim()

    try {
      const res = await fetch(`${API}/api/online-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customer.name + (customer.table ? ` (${customer.table})` : ''),
          customerPhone: customer.phone || '-',
          customerEmail: customer.email || '',
          customerAddress: customer.table || 'Meja Dine-in',
          orderType,
          orderNotes: cleanNotes,
          items: cart.map(i => ({
            id_menu: i.id_menu,
            name: i.name,
            price: i.price,
            quantity: i.quantity,
            notes: [i.variantName ? `Varian: ${i.variantName}` : null, i.notes ? `Catatan: ${i.notes}` : null].filter(Boolean).join(' | ') || null
          }))
        })
      })

      if (res.ok) {
        const data = await res.json()
        setOrderResult(data)
        saveOrderToHistory(data)
        setCart([])
        setStep('success')
      } else {
        const err = await res.json().catch(() => ({}))
        setErrorMessage(err.error || 'Gagal mengirimkan pesanan ke kasir.')
      }
    } catch(e) {
      setErrorMessage('Terjadi gangguan koneksi ke server. Pastikan Anda terhubung ke internet.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 1. STEP: REGISTRASI PELANGGAN & NOMOR MEJA (PRIVASI TERJAGA)
  // ─────────────────────────────────────────────────────────────
  if (step === 'register') {
    return (
      <div className="h-dvh w-full bg-[#f8f9fa] overflow-y-auto px-4 py-6 sm:p-6 select-none">
        <div className="min-h-full flex items-center justify-center">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100 animate-in fade-in zoom-in-95 duration-300 my-auto">
            
            {/* Header Centered Stack */}
            <div className="bg-[#001D3D] px-6 py-6 sm:py-7 text-center text-white flex flex-col items-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/10 rounded-2xl mb-3 p-2 backdrop-blur-sm border border-white/10 shadow-lg flex items-center justify-center">
                <img 
                  src="/logo.png" 
                  alt="Logo SBA" 
                  className="w-full h-full object-contain" 
                  onError={(e) => { 
                    e.target.onerror = null; 
                    e.target.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='9' cy='21' r='1'%3E%3C/circle%3E%3Ccircle cx='20' cy='21' r='1'%3E%3C/circle%3E%3Cpath d='M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6'%3E%3C/path%3E%3C/svg%3E"; 
                  }} 
                />
              </div>
              <span className="bg-[#FFC300] text-[#001D3D] text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider mb-2 shadow-xs">
                Self-Order QR
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Soto Bening Ambarawa</h1>
              <p className="text-xs sm:text-sm text-blue-200/90 mt-1">Pesan mandiri langsung dari meja Anda</p>
            </div>

            {/* Form Input (Tanpa Login: Meja, Nama, No. HP, Email) */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleRegisterSubmit()
              }}
              className="p-5 sm:p-7 space-y-4"
            >
              {/* Nomor Meja */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 ml-1 flex items-center gap-1.5">
                  <UtensilsCrossed size={14} className="text-[#001D3D]"/> Nomor Meja <span className="text-red-500">*</span>
                </label>
                <input 
                  type="text" 
                  value={customer.table} 
                  onChange={e => setCustomer(c => ({ ...c, table: e.target.value }))}
                  placeholder="Contoh: Meja 04" 
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-[#001D3D]/15 focus:border-[#001D3D] outline-none transition-all text-sm font-bold text-gray-800"
                  required
                />
              </div>

              {/* Nama Pemesan */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 ml-1 flex items-center gap-1.5">
                  <User size={14} className="text-[#001D3D]"/> Nama Pemesan <span className="text-red-500">*</span>
                </label>
                <input 
                  type="text" 
                  value={customer.name} 
                  onChange={e => setCustomer(c => ({ ...c, name: e.target.value }))}
                  placeholder="Masukkan nama Anda" 
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-[#001D3D]/15 focus:border-[#001D3D] outline-none transition-all text-sm text-gray-800 font-medium"
                  required
                />
              </div>

              {/* No. Handphone / WhatsApp */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 ml-1 flex items-center gap-1.5">
                  <Phone size={14} className="text-[#001D3D]"/> No. WhatsApp / HP <span className="text-gray-400 font-medium">(Opsional)</span>
                </label>
                <input 
                  type="tel" 
                  value={customer.phone} 
                  onChange={e => setCustomer(c => ({ ...c, phone: e.target.value }))}
                  placeholder="08xxxxxxxxxx" 
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-[#001D3D]/15 focus:border-[#001D3D] outline-none transition-all text-sm text-gray-800"
                />
                <p className="text-[11px] text-gray-400 ml-1">Untuk menerima struk digital &amp; update status pesanan.</p>
              </div>

              {/* Email (Opsional) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 ml-1 flex items-center gap-1.5">
                  <Mail size={14} className="text-[#001D3D]"/> Email <span className="text-gray-400 font-medium">(Opsional)</span>
                </label>
                <input 
                  type="email" 
                  value={customer.email} 
                  onChange={e => setCustomer(c => ({ ...c, email: e.target.value }))}
                  placeholder="email@contoh.com" 
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-[#001D3D]/15 focus:border-[#001D3D] outline-none transition-all text-sm text-gray-800"
                />
              </div>

              <button 
                type="submit"
                className="w-full mt-2 py-3.5 bg-[#001D3D] hover:bg-black text-white rounded-2xl font-black shadow-lg shadow-blue-900/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
              >
                <span>Mulai Pilih Menu</span>
                <ChevronRight size={18} className="text-[#FFC300]"/>
              </button>

              <p className="text-[11px] text-center text-gray-400 pt-1">
                Alur: Pilih Menu → Bayar di Kasir → Pesanan Dimasak
              </p>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // ─────────────────────────────────────────────────────────────
  // 2. STEP: HALAMAN KERANJANG (PERSIS CART.JSX SISTEM KASIR POS)
  // ─────────────────────────────────────────────────────────────
  if (step === 'cart') {
    const ORDER_TYPES = [
      { label: 'Makan di Tempat', value: 'Makan di tempat' },
      { label: 'Bawa Pulang', value: 'Bawa pulang' }
    ]

    return (
      <div className="flex flex-col h-dvh w-full bg-[#f8fafc] text-gray-900 font-sans max-w-lg mx-auto border-x border-gray-200 shadow-xl select-none overflow-hidden">
        
        {/* Header */}
        <header className="shrink-0 bg-white/95 backdrop-blur-xl border-b border-gray-200/60 shadow-[0_2px_15px_rgba(0,0,0,0.03)] pt-[env(safe-area-inset-top,0px)] z-20">
          <div className="h-14 px-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setStep('menu')} 
                className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-full transition-colors text-gray-700 -ml-2 cursor-pointer" 
                aria-label="Kembali"
              >
                <ArrowLeft size={22} strokeWidth={2.5} />
              </button>
              <h1 className="font-black text-base tracking-tight text-gray-900">
                Detail Pesanan
              </h1>
            </div>
            <div>
              {cart.length > 0 && (
                <button 
                  onClick={() => setCart([])} 
                  className="text-xs text-red-500 font-bold hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  Hapus Semua
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain pb-6">
          
          {errorMessage && (
            <div className="m-4 flex items-center gap-2 p-3.5 bg-red-50 text-red-700 rounded-2xl border border-red-200 text-xs font-bold">
              <AlertCircle size={18} className="shrink-0 text-red-500"/>
              <p>{errorMessage}</p>
            </div>
          )}

          {/* Customer & Order Type Grid (Persis Cart.jsx) */}
          <div className="grid grid-cols-1 gap-0 border-b border-gray-100 bg-white">
            
            {/* Customer Button / Info Bar */}
            <button 
              onClick={() => setStep('register')}
              className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-5 border-b border-gray-100 hover:bg-gray-50 active:bg-gray-100 transition-colors group text-left w-full cursor-pointer"
            >
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-10 h-10 bg-blue-50 text-[#001D3D] rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  <User size={20} />
                </div>
                <div>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">
                    Pelanggan
                  </p>
                  <span className="font-bold text-base text-gray-800 block">
                    {customer.name} • <span className="text-[#001D3D] font-black">{customer.table}</span>
                  </span>
                </div>
              </div>
              <span className="text-xs font-bold text-[#001D3D] bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                Ubah
              </span>
            </button>

            {/* Order Type Toggle (Persis Cart.jsx) */}
            <div className="px-6 py-5 bg-gray-50/30">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3">
                Tipe Pesanan <span className="text-red-400">*</span>
              </p>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {ORDER_TYPES.map(type => (
                  <button
                    key={type.value}
                    onClick={() => setOrderType(type.value)}
                    className={`px-5 py-2.5 rounded-xl text-xs font-black border transition-all shrink-0 flex items-center gap-2 cursor-pointer ${
                      orderType === type.value
                        ? 'bg-[#001D3D] border-[#001D3D] text-white shadow-lg shadow-blue-900/20 scale-105'
                        : 'bg-white border-gray-200 text-gray-500 hover:border-gray-400'
                    }`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Daftar Item Pesanan (Persis Cart.jsx) */}
          <div className="px-4 sm:px-6 pt-4">
            <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4 px-2">
              Daftar Item ({cartCount})
            </h2>

            {cart.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-white rounded-3xl border-2 border-dashed border-gray-200 p-6">
                <Package size={40} className="text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 font-bold">Keranjang Anda masih kosong</p>
                <button 
                  onClick={() => setStep('menu')} 
                  className="mt-4 bg-[#001D3D] text-white px-6 py-2.5 rounded-xl font-black text-xs hover:bg-black transition-all cursor-pointer"
                >
                  Pilih Menu Sekarang
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map(item => {
                  const itemId = item.cartItemId || item.id_menu

                  return (
                    <div key={itemId} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-xs hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start mb-3">
                        <div className="min-w-0 pr-2">
                          <span className="font-bold text-base text-gray-800 leading-tight block truncate">
                            {item.name}
                          </span>
                          {item.variantName && (
                            <span className="inline-block mt-1 text-[10px] bg-blue-50 text-[#001D3D] font-black px-2 py-0.5 rounded-full border border-blue-100 uppercase tracking-wider">
                              Varian: {item.variantName}
                            </span>
                          )}
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-gray-400 font-medium">@Rp{(item.price || 0).toLocaleString('id-ID')}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-black text-base text-[#001D3D]">
                            Rp{((item.price || 0) * item.quantity).toLocaleString('id-ID')}
                          </p>
                        </div>
                      </div>

                      {/* Stepper Kuantitas (Persis Cart.jsx) */}
                      <div className="flex items-center justify-between bg-gray-50 rounded-xl p-2 mb-2">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">
                          Kuantitas
                        </p>
                        <div className="flex items-center bg-white rounded-lg border border-gray-200 shadow-xs overflow-hidden">
                          <button
                            onClick={() => {
                              if (item.quantity === 1) removeItem(itemId)
                              else updateQty(itemId, -1)
                            }}
                            className="w-10 h-10 flex items-center justify-center text-gray-500 hover:bg-red-50 hover:text-red-500 transition-colors active:scale-90 cursor-pointer"
                          >
                            <Minus size={16} strokeWidth={3} />
                          </button>
                          <div className="w-10 text-center font-black text-sm text-gray-800">
                            {item.quantity}
                          </div>
                          <button
                            onClick={() => updateQty(itemId, 1)}
                            className="w-10 h-10 flex items-center justify-center text-gray-800 hover:bg-blue-50 hover:text-[#001D3D] transition-colors active:scale-90 cursor-pointer"
                          >
                            <Plus size={16} strokeWidth={3} />
                          </button>
                        </div>
                      </div>
                      
                      {/* Catatan Item Individual (Persis Cart.jsx) */}
                      <div className="bg-gray-50/70 rounded-xl border border-gray-100 p-2.5">
                        <input 
                          type="text" 
                          value={item.notes || ''}
                          onChange={(e) => updateItemNotes(itemId, e.target.value)}
                          placeholder="Catatan menu (opsional: tidak pakai seledri, kuah panas)..."
                          className="w-full bg-transparent text-xs outline-none text-gray-700 placeholder-gray-400"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Catatan Khusus untuk Dapur */}
            <div className="mt-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
              <label className="text-xs font-bold text-gray-700 mb-1.5 flex items-center gap-1.5">
                <MessageSquare size={14} className="text-[#001D3D]"/> Catatan Khusus Pesanan Meja (Opsional)
              </label>
              <textarea 
                value={orderNotes} 
                onChange={e => setOrderNotes(e.target.value)} 
                rows={2} 
                placeholder="Contoh: Disajikan bersamaan, sambal dipisah di mangkuk kecil..."
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-[#001D3D] focus:border-transparent transition-all resize-none mt-1"
              />
            </div>

            {/* PEMBERITAHUAN METODE PEMBAYARAN: STRICTLY BAYAR DI KASIR SEBELUM DIMASAK */}
            <div className="mt-4 bg-gradient-to-br from-amber-50 to-orange-50/50 p-4 rounded-2xl border border-amber-200/80 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-[#001D3D] text-[#FFC300] rounded-xl flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <ReceiptText size={20} />
                </div>
                <div>
                  <h4 className="font-black text-xs sm:text-sm text-[#001D3D]">
                    Wajib Bayar di Kasir Sebelum Dimasak
                  </h4>
                  <p className="text-[11px] text-gray-600 leading-relaxed mt-1">
                    Pemesanan mandiri (QR) tidak mendukung Open Bill. Setelah kirim pesanan, silakan segera menuju kasir untuk membayar (<span className="font-bold text-gray-800">Tunai atau QRIS Kasir</span>) dengan menyebutkan <span className="font-bold text-[#001D3D]">Nomor Antrean</span> agar pesanan langsung dimasak.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Footer Bar (Flex shrink-0: tidak menutupi konten saat scroll / keyboard muncul) */}
        {cart.length > 0 && (
          <div className="shrink-0 p-3 sm:p-4 bg-white border-t border-gray-200/80 shadow-[0_-6px_20px_rgba(0,0,0,0.06)] z-20 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Total ({cartCount} menu)</p>
                  <p className="font-black text-lg sm:text-xl text-[#001D3D]">Rp{cartTotal.toLocaleString('id-ID')}</p>
                </div>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-lg">
                  Bayar di Kasir
                </span>
              </div>

              <button 
                onClick={handlePlaceOrder}
                disabled={isSubmitting}
                className="w-full py-3.5 bg-[#001D3D] hover:bg-black text-white rounded-2xl font-black text-sm tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-blue-900/20 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"/>
                    <span>Mengirim Pesanan...</span>
                  </div>
                ) : (
                  <>
                    <Send size={16} className="text-[#FFC300]"/>
                    <span>Kirim Pesanan &amp; Bayar di Kasir</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ─────────────────────────────────────────────────────────────
  // 3. STEP: HALAMAN PELACAKAN STATUS PESANAN (RESPONSIVE & SCROLLABLE)
  // ─────────────────────────────────────────────────────────────
  if (step === 'success') {
    const st = orderResult?.status || 'pending'
    return (
      <div className="flex flex-col h-dvh w-full bg-[#f8f9fa] max-w-lg mx-auto border-x border-gray-200 shadow-xl select-none overflow-hidden">
        <header className="shrink-0 bg-white border-b border-gray-100 px-4 h-14 flex items-center justify-between pt-[env(safe-area-inset-top,0px)]">
          <span className="font-black text-base text-gray-900">Status Pesanan</span>
          <StatusBadge status={st}/>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-10 space-y-4">
          
          {/* Kartu Status Header */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-gray-100 text-center relative overflow-hidden">
            <div className="bg-[#001D3D] text-white py-1 px-3.5 rounded-full inline-block text-[10px] font-black uppercase tracking-widest mb-3">
              Pesanan Berhasil Terkirim
            </div>

            <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-md ${st === 'completed' ? 'bg-emerald-500 text-white' : st === 'cancelled' ? 'bg-red-500 text-white' : st === 'confirmed' ? 'bg-blue-600 text-white' : 'bg-amber-400 text-[#001D3D]'}`}>
              {st === 'completed' ? <CheckCircle size={30}/> : st === 'cancelled' ? <X size={30}/> : st === 'confirmed' ? <ChefHat size={30} className="animate-pulse"/> : <Clock size={30} className="animate-pulse"/>}
            </div>

            <h2 className="text-lg sm:text-xl font-black text-gray-900 mb-1">
              {st === 'completed'
                ? 'Pesanan Siap Saji!'
                : st === 'confirmed'
                ? 'Pesanan Sedang Dimasak'
                : st === 'cancelled'
                ? 'Pesanan Dibatalkan'
                : 'Menunggu Pembayaran di Kasir'}
            </h2>
            <p className="text-gray-500 text-xs leading-relaxed max-w-xs mx-auto">
              {st === 'completed'
                ? 'Hidangan Anda telah siap disajikan. Terima kasih, selamat menikmati!'
                : st === 'confirmed'
                ? 'Pembayaran diterima! Koki kami sedang menyiapkan hidangan segar untuk Anda.'
                : st === 'cancelled'
                ? 'Maaf, pesanan Anda telah dibatalkan oleh kasir.'
                : 'Silakan lakukan pembayaran di kasir terlebih dahulu dengan menyebutkan Nomor Antrean agar pesanan segera dimasak.'}
            </p>

            {/* Stepper Status Realtime: Menunggu Pembayaran → Dimasak → Siap Saji */}
            <div className="mt-5 pt-4 border-t border-gray-100 grid grid-cols-3 items-start gap-2 relative">
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-xs ${
                  st === 'confirmed' || st === 'completed'
                    ? 'bg-emerald-500 text-white'
                    : st === 'cancelled'
                    ? 'bg-red-500 text-white'
                    : 'bg-amber-400 text-[#001D3D] animate-pulse'
                }`}>
                  {st === 'confirmed' || st === 'completed' ? '✓' : '1'}
                </div>
                <span className="text-[10px] font-bold text-gray-700 mt-1.5 leading-tight">Menunggu<br/>Pembayaran</span>
              </div>
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-xs ${
                  st === 'completed'
                    ? 'bg-emerald-500 text-white'
                    : st === 'confirmed'
                    ? 'bg-blue-600 text-white animate-pulse'
                    : 'bg-gray-200 text-gray-400'
                }`}>
                  {st === 'completed' ? '✓' : '2'}
                </div>
                <span className="text-[10px] font-bold text-gray-700 mt-1.5 leading-tight">Dimasak</span>
              </div>
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-xs ${st === 'completed' ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-400'}`}>
                  {st === 'completed' ? '✓' : '3'}
                </div>
                <span className="text-[10px] font-bold text-gray-700 mt-1.5 leading-tight">Siap Saji</span>
              </div>
            </div>

            <button 
              onClick={async () => {
                try {
                  const r = await fetch(`${API}/api/online-order/${orderResult.orderNo}`)
                  if (r.ok) setOrderResult(await r.json())
                } catch(e) {}
              }} 
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-gray-50 border border-gray-200 rounded-full text-xs font-bold text-gray-700 hover:bg-gray-100 active:scale-95 transition-all cursor-pointer"
            >
              <RefreshCw size={12}/> Refresh Status Realtime
            </button>
          </div>

          {/* Rincian Nota & Antrean (Desain Lama) */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3 text-sm shadow-xs">
            <div className="flex justify-between items-center pb-2 border-b border-gray-100">
              <span className="text-gray-400 text-xs">Nomor Antrean Dapur</span>
              <span className="text-2xl font-black text-[#001D3D] bg-amber-50 px-3 py-1 rounded-xl border border-amber-200">
                #{orderResult?.queueNo || '08'}
              </span>
            </div>

            <div className="flex justify-between"><span className="text-gray-400">No. Order</span><span className="font-bold text-gray-900">{orderResult?.orderNo}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Meja / Pelanggan</span><span className="font-bold text-gray-900">{customer.table} • {customer.name}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Tipe Pesanan</span><span className="font-bold text-gray-900">{orderType}</span></div>
            <div className="flex justify-between items-center"><span className="text-gray-400">Status Dapur</span><StatusBadge status={st}/></div>

            {orderResult?.notes && (
              <div className="pt-2 border-t border-gray-50">
                <span className="text-gray-400 text-xs block mb-1">Catatan Pesanan:</span>
                <p className="text-gray-700 font-medium italic bg-gray-50 p-2.5 rounded-xl text-xs leading-relaxed">"{orderResult.notes}"</p>
              </div>
            )}

            <div className="border-t border-dashed border-gray-200 pt-3 space-y-2">
              <span className="text-xs font-bold text-gray-500 block mb-1">Menu yang Dipesan:</span>
              {(orderResult?.items || []).map((it, i) => (
                <div key={i} className="space-y-0.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-700 font-medium">{it.quantity}x {it.menuName || it.name}</span>
                    <span className="font-bold text-gray-900">Rp{((it.price || 0) * (it.quantity || 1)).toLocaleString('id-ID')}</span>
                  </div>
                  {it.notes && (
                    <p className="text-[11px] text-amber-700 italic pl-3">↳ {it.notes}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-gray-200 pt-3 flex justify-between font-black text-base text-[#001D3D]">
              <span>TOTAL TAGIHAN</span>
              <span>Rp{(orderResult?.totalAmount || 0).toLocaleString('id-ID')}</span>
            </div>
          </div>

          {/* Tombol Aksi */}
          <div className="space-y-2.5">
            {(st === 'completed' || st === 'confirmed') ? (
              <button 
                onClick={() => setShowReceiptModal(true)} 
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Download size={16} /> Lihat &amp; Unduh Struk Digital (Kasir)
              </button>
            ) : (
              <button 
                onClick={handleDownloadReceipt} 
                className="w-full py-3.5 bg-[#001D3D] hover:bg-black text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all cursor-pointer"
              >
                <Download size={16} className="text-[#FFC300]"/> Unduh Slip Antrean Pembayaran (PNG)
              </button>
            )}

            <button 
              onClick={() => {
                setStep('menu')
                setOrderResult(null)
                setOrderNotes('')
                setShowReceiptModal(false)
              }} 
              className="w-full py-3 bg-white hover:bg-gray-50 text-[#001D3D] border border-gray-200 rounded-2xl font-bold text-sm text-center active:scale-95 transition-all cursor-pointer"
            >
              + Tambah Menu Pesanan Lain
            </button>
          </div>
        </div>

        {/* Modal Struk Digital Resmi (Identik dengan Struk Kasir) */}
        {showReceiptModal && orderResult && (
          <ShareReceiptModal
            transaction={{
              ...orderResult,
              total: orderResult.totalAmount || 0,
              method: orderResult.paymentType && orderResult.paymentType !== 'pending' ? orderResult.paymentType : 'CASH',
              received: orderResult.totalAmount || 0,
              change: 0,
              cashierName: orderResult.cashierName && orderResult.cashierName !== '-' ? orderResult.cashierName : 'Kasir',
              customerName: orderResult.customerName || `${customer.name} (${customer.table})`,
              timestamp: new Date(orderResult.createdAt || Date.now()).toLocaleString('id-ID', {
                day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit'
              })
            }}
            onClose={() => setShowReceiptModal(false)}
          />
        )}
      </div>
    )
  }

  // ─────────────────────────────────────────────────────────────
  // 4. STEP: KATALOG MENU (PERSIS KATALOGLIST.JSX SISTEM KASIR POS)
  // ─────────────────────────────────────────────────────────────
  const filtered = menus.filter(m => {
    const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = selectedCategoryId ? m.id_category === selectedCategoryId : true
    return matchesSearch && matchesCategory
  })

  const sorted = [...filtered].sort((a, b) => {
    const priceA = Number(a.priceDineIn || a.price || 0)
    const priceB = Number(b.priceDineIn || b.price || 0)
    const stockA = Number(a.stock ?? 999)
    const stockB = Number(b.stock ?? 999)
    const idA = Number(a.id_menu || 0)
    const idB = Number(b.id_menu || 0)

    switch (sortBy) {
      case 'name_asc': return a.name.localeCompare(b.name)
      case 'name_desc': return b.name.localeCompare(a.name)
      case 'price_asc': return priceA - priceB
      case 'price_desc': return priceB - priceA
      case 'stock_desc': return stockB - stockA
      default: return idB - idA
    }
  })

  const activeSortLabel = SORT_OPTIONS.find(o => o.id === sortBy)?.label || 'Urutan Terbaru'

  return (
    <div className="flex flex-col h-dvh bg-[#f8fafc] max-w-lg mx-auto border-x border-gray-200 shadow-xl relative select-none overflow-hidden">
      
      {/* Top Bar (Persis KatalogList.jsx) */}
      <div className="shrink-0 bg-white border-b border-gray-100 z-20">
        <div className="px-4 sm:px-5 pt-4 pb-2 flex items-center justify-between gap-4">
          {!isSearchOpen ? (
            <>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#001D3D] rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-900/10">
                  <LayoutGrid size={20} />
                </div>
                <div>
                  <h2 className="font-black text-lg tracking-tight leading-none mb-1 text-gray-900">Menu Katalog</h2>
                  <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{sorted.length} Produk Tersedia</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setIsSearchOpen(true)} 
                  className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-[#001D3D] transition-colors cursor-pointer"
                >
                  <Search size={18} />
                </button>
                <button 
                  onClick={() => setViewMode(v => v === 'list' ? 'grid' : 'list')} 
                  className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-[#001D3D] transition-colors cursor-pointer"
                >
                  {viewMode === 'list' ? <LayoutGrid size={18} /> : <List size={18} />}
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center bg-gray-50 border border-gray-200 rounded-2xl px-4 py-2 animate-in slide-in-from-top-2 duration-300">
              <Search size={18} className="text-gray-400 mr-3" />
              <input 
                autoFocus
                type="text" 
                placeholder="Cari menu soto..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent text-sm font-bold outline-none py-1.5 placeholder-gray-400 text-gray-800"
              />
              <button 
                onClick={() => { setIsSearchOpen(false); setSearchQuery('') }} 
                className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          )}
        </div>

        {/* Customer & Meja Info Bar (Bersih, Privasi Aman) + Tombol Riwayat Pesanan Saya */}
        <div className="px-4 sm:px-5 py-2 bg-blue-50/50 flex items-center justify-between gap-2 border-t border-b border-blue-100/50">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"/>
            <span className="text-xs font-bold text-gray-700 truncate">
              {customer.table} • {customer.name}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {orderHistory.length > 0 && (
              <button
                onClick={() => {
                  setShowHistoryModal(true)
                  refreshOrderHistory()
                }}
                className="inline-flex items-center gap-1 text-[11px] font-black text-white bg-[#001D3D] hover:bg-black px-2.5 py-1 rounded-lg shadow-xs cursor-pointer transition-all active:scale-95"
              >
                <ReceiptText size={12} className="text-[#FFC300]" />
                <span>Pesanan ({orderHistory.length})</span>
              </button>
            )}
            <button 
              onClick={() => setStep('register')} 
              className="text-[11px] font-bold text-[#001D3D] hover:underline cursor-pointer"
            >
              Ubah
            </button>
          </div>
        </div>

        {/* Categories Carousel (Persis KatalogList.jsx) */}
        <div className="flex flex-nowrap gap-2 sm:gap-3 px-4 sm:px-5 py-3 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSelectedCategoryId(null)}
            className={`shrink-0 px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
              selectedCategoryId === null 
                ? 'bg-[#001D3D] text-white shadow-xl shadow-blue-900/20' 
                : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
            }`}
          >
            Semua
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id_category}
              onClick={() => setSelectedCategoryId(selectedCategoryId === cat.id_category ? null : cat.id_category)}
              className={`shrink-0 px-5 sm:px-6 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                selectedCategoryId === cat.id_category 
                  ? 'bg-[#001D3D] text-white shadow-xl shadow-blue-900/20' 
                  : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 pt-3 pb-6 bg-[#f8fafc]">
        
        {/* Filters & Sorting Info */}
        <div className="flex items-center justify-between mb-3 relative">
          <button 
            onClick={() => setIsSortOpen(!isSortOpen)}
            className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-white rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-500 hover:bg-gray-50 transition-all border border-gray-100 active:border-gray-200 cursor-pointer shadow-xs"
          >
            <ArrowUpDown size={12} />
            {activeSortLabel}
            <ChevronDown size={12} className={`transition-transform duration-300 ${isSortOpen ? 'rotate-180' : ''}`} />
          </button>
          
          {isSortOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsSortOpen(false)}/>
              <div className="absolute left-0 top-full mt-2 z-50 w-56 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-3 border-b border-gray-50 bg-gray-50/50">
                  <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Urutkan Berdasarkan</p>
                </div>
                <div className="py-1">
                  {SORT_OPTIONS.map(opt => (
                    <button
                      key={opt.id}
                      onClick={() => { setSortBy(opt.id); setIsSortOpen(false); }}
                      className={`w-full text-left px-4 py-2.5 text-xs font-bold transition-colors flex items-center justify-between cursor-pointer ${
                        sortBy === opt.id ? 'bg-blue-50 text-[#001D3D]' : 'text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {opt.label}
                      {sortBy === opt.id && <div className="w-1.5 h-1.5 rounded-full bg-[#001D3D]" />}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <span className="text-[11px] font-bold text-gray-400">
            {sorted.length} Menu
          </span>
        </div>

        {/* Loading / Empty State */}
        {loading ? (
          <div className="flex flex-col h-64 bg-white items-center justify-center rounded-3xl border border-gray-100 p-8 shadow-xs">
            <div className="w-10 h-10 border-4 border-gray-100 border-t-[#001D3D] rounded-full animate-spin mb-3" />
            <span className="text-[10px] text-gray-400 font-black uppercase tracking-[0.2em]">Memuat Menu Segar...</span>
          </div>
        ) : sorted.length === 0 ? (
          <div className="py-20 text-center bg-white rounded-3xl border border-dashed border-gray-200 p-6">
            <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Package size={28} className="text-gray-300" />
            </div>
            <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Menu Tidak Ditemukan</p>
          </div>
        ) : (
          <div className={viewMode === 'grid' ? "grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5" : "space-y-3"}>
            {sorted.map(menu => {
              const vars = getMenuVariants(menu)
              const hasVars = vars.length > 0
              const handleClick = () => {
                if (hasVars) {
                  setSelectedVariantMenu({ ...menu, variants: vars })
                } else {
                  addToCart(menu)
                }
              }

              return viewMode === 'grid' ? (
                <GridItem 
                  key={menu.id_menu} 
                  menu={menu} 
                  variants={vars} 
                  hasVars={hasVars} 
                  onClick={handleClick}
                  inCart={cart.find(i => i.id_menu === menu.id_menu)}
                  onPlus={() => addToCart(menu)}
                  onMinus={() => updateQty(menu.id_menu, -1)}
                />
              ) : (
                <ListItem 
                  key={menu.id_menu} 
                  menu={menu} 
                  variants={vars} 
                  hasVars={hasVars} 
                  onClick={handleClick}
                  inCart={cart.find(i => i.id_menu === menu.id_menu)}
                  onPlus={() => addToCart(menu)}
                  onMinus={() => updateQty(menu.id_menu, -1)}
                />
              )
            })}
          </div>
        )}
      </div>

      {/* BOTTOM CART BAR (Flex shrink-0: tidak menutupi item menu terbawah di mobile) */}
      {cartCount > 0 && (
        <div className="shrink-0 z-30 p-3 sm:p-4 bg-white/95 backdrop-blur-md border-t border-gray-200/80 shadow-[0_-6px_20px_rgba(0,0,0,0.08)] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            onClick={() => setStep('cart')}
            className="w-full bg-[#001D3D] hover:bg-black text-white rounded-2xl py-3.5 px-4 flex items-center justify-between shadow-xl shadow-blue-900/30 transition-all active:scale-[0.98] cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="relative bg-[#FFC300] text-[#001D3D] p-2 rounded-xl font-black shadow-xs">
                <ShoppingCart size={18}/>
                <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              </div>
              <div className="text-left">
                <p className="font-black text-xs text-white leading-tight">{cartCount} Menu Dipilih</p>
                <p className="text-[10px] text-blue-200 font-medium">Buka rincian & bayar di kasir</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-black text-sm text-[#FFC300]">Rp{cartTotal.toLocaleString('id-ID')}</span>
              <div className="w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center text-white">
                <ChevronRight size={16}/>
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Modal Pemilihan Varian (Persis KatalogList.jsx) */}
      {selectedVariantMenu && (
        <div 
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setSelectedVariantMenu(null)}
        >
          <div 
            className="w-full max-w-md bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] p-6 pb-8 shadow-2xl space-y-5 animate-in slide-in-from-bottom-8 duration-300 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 shrink-0">
              <div>
                <h2 className="font-black text-lg text-gray-900 tracking-tight">{selectedVariantMenu.name}</h2>
                <p className="text-xs text-gray-400 font-medium">Pilih varian porsi / menu</p>
              </div>
              <button 
                onClick={() => setSelectedVariantMenu(null)}
                className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-all cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Order Type Toggle Pills (Dine In / Take Away) */}
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setVariantOrderType('dinein')}
                className={`px-5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  variantOrderType === 'dinein'
                    ? 'bg-[#001D3D] text-white shadow-md shadow-blue-900/20'
                    : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Dine In
              </button>
              <button
                type="button"
                onClick={() => setVariantOrderType('takeaway')}
                className={`px-5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  variantOrderType === 'takeaway'
                    ? 'bg-[#001D3D] text-white shadow-md shadow-blue-900/20'
                    : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Take Away
              </button>
            </div>

            {/* Variant List */}
            <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-gray-100 -mx-2 px-2 pb-6">
              {getMenuVariants(selectedVariantMenu).map((v) => {
                const varPrice = variantOrderType === 'takeaway'
                  ? (v.priceTakeaway || v.price)
                  : (v.priceDineIn || v.price)

                return (
                  <button
                    key={v.id || v.name}
                    type="button"
                    onClick={() => {
                      addToCart(selectedVariantMenu, v, variantOrderType)
                      setSelectedVariantMenu(null)
                    }}
                    className="w-full flex items-center justify-between py-4 hover:bg-blue-50/40 px-3 rounded-2xl transition-all text-left group cursor-pointer"
                  >
                    <div>
                      <p className="font-bold text-sm text-gray-900 group-hover:text-[#001D3D] transition-colors">
                        {v.name}
                      </p>
                      <p className="text-xs text-gray-400 font-medium mt-0.5">
                        {v.stock !== null && v.stock !== undefined && v.stock !== '' ? `${v.stock} Stok` : 'Tersedia'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-sm text-gray-900 group-hover:text-[#001D3D]">
                        Rp{Number(varPrice).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
      {/* Modal Riwayat Pesanan & Struk Sebelumnya */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setShowHistoryModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[85dvh] flex flex-col animate-in slide-in-from-bottom-8 duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 shrink-0">
              <div>
                <h3 className="font-black text-base text-gray-900">Riwayat Pesanan Saya</h3>
                <p className="text-[11px] text-gray-400">Lihat status &amp; unduh struk pesanan sebelumnya</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={refreshOrderHistory}
                  className="p-2 rounded-full text-gray-500 hover:bg-gray-100 cursor-pointer"
                  title="Perbarui Status"
                >
                  <RefreshCw size={16} />
                </button>
                <button
                  onClick={() => setShowHistoryModal(false)}
                  className="p-2 rounded-full text-gray-500 hover:bg-gray-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain py-3 space-y-3">
              {orderHistory.map((ord) => {
                const isPaid = ord.status === 'confirmed' || ord.status === 'completed'
                return (
                  <div key={ord.orderNo} className="bg-gray-50 border border-gray-100 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-black text-sm text-gray-900">{ord.orderNo} · Antrean #{ord.queueNo || '-'}</p>
                        <p className="text-[11px] text-gray-400">
                          {new Date(ord.createdAt || Date.now()).toLocaleString('id-ID', {
                            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                          })}
                        </p>
                      </div>
                      <StatusBadge status={ord.status || 'pending'} />
                    </div>

                    <div className="text-xs text-gray-600 space-y-0.5">
                      {(ord.items || []).slice(0, 3).map((it, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span className="truncate pr-2">{it.quantity}x {it.menuName || it.name}</span>
                          <span className="font-bold shrink-0">Rp{((it.price || 0) * (it.quantity || 1)).toLocaleString('id-ID')}</span>
                        </div>
                      ))}
                      {(ord.items || []).length > 3 && (
                        <p className="text-[10px] text-gray-400 italic">+ {ord.items.length - 3} menu lainnya</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-200/70">
                      <span className="font-black text-sm text-[#001D3D]">
                        Rp{(ord.totalAmount || 0).toLocaleString('id-ID')}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setOrderResult(ord)
                            setShowHistoryModal(false)
                            setStep('success')
                          }}
                          className="px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-[11px] font-bold text-gray-700 hover:bg-gray-100 cursor-pointer"
                        >
                          Status
                        </button>
                        {isPaid && (
                          <button
                            onClick={() => setReceiptTarget(ord)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Download size={12} /> Struk
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal Struk Digital dari Riwayat Pesanan */}
      {receiptTarget && (
        <ShareReceiptModal
          transaction={{
            ...receiptTarget,
            total: receiptTarget.totalAmount || 0,
            method: receiptTarget.paymentType && receiptTarget.paymentType !== 'pending' ? receiptTarget.paymentType : 'CASH',
            received: receiptTarget.totalAmount || 0,
            change: 0,
            cashierName: receiptTarget.cashierName && receiptTarget.cashierName !== '-' ? receiptTarget.cashierName : 'Kasir',
            customerName: receiptTarget.customerName || `${customer.name} (${customer.table})`,
            timestamp: new Date(receiptTarget.createdAt || Date.now()).toLocaleString('id-ID', {
              day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit'
            })
          }}
          onClose={() => setReceiptTarget(null)}
        />
      )}
    </div>
  )
}

// ─── StatusBadge Component (Desain Lama) ───
function StatusBadge({ status }) {
  const s = {
    pending: 'bg-amber-100 text-amber-800 border-amber-200',
    confirmed: 'bg-blue-100 text-blue-800 border-blue-200',
    completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    cancelled: 'bg-red-100 text-red-800 border-red-200'
  }
  const l = {
    pending: 'Menunggu Pembayaran',
    confirmed: 'Dimasak',
    completed: 'Siap Saji',
    cancelled: 'Dibatalkan'
  }
  return (
    <span className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider border ${s[status] || s.pending}`}>
      {l[status] || status}
    </span>
  )
}

// ─── GridItem Component (Exact same style as KatalogList.jsx) ───
function GridItem({ menu, variants, hasVars, onClick, inCart, onPlus, onMinus }) {
  const isOutOfStock = menu.trackStock && menu.stock <= 0
  const vars = variants || getMenuVariants(menu)
  const activeVars = hasVars !== undefined ? hasVars : vars.length > 0
  const displayPrice = menu.priceDineIn || menu.price || 0
  
  return (
    <div 
      onClick={onClick}
      className={`relative group animate-in fade-in zoom-in-95 duration-500 cursor-pointer ${isOutOfStock ? 'opacity-60' : ''}`}
    >
      <div 
        className="w-full aspect-square bg-gray-50 rounded-[1.5rem] border border-gray-100 overflow-hidden mb-2 relative group-active:scale-[0.97] transition-all shadow-sm hover:shadow-md"
      >
        {menu.image ? (
          <img src={menu.image} alt={menu.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center">
            <div className="w-8 h-8 bg-white rounded-xl flex items-center justify-center mb-1 shadow-sm">
              <Package size={14} className="text-gray-300" />
            </div>
            <p className="text-[9px] font-black text-gray-300 uppercase tracking-tighter truncate w-full">{menu.name}</p>
          </div>
        )}
        
        {/* Badge Stok / Variant */}
        {activeVars ? (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest bg-blue-600/90 text-white backdrop-blur-md shadow-sm">
            Variant
          </div>
        ) : (
          menu.trackStock && (
            <div className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest backdrop-blur-md shadow-sm ${
              menu.stock <= 0 ? 'bg-rose-500/90 text-white' : 
              menu.stock <= 5 ? 'bg-amber-400/90 text-gray-900' :
              'bg-emerald-500/90 text-white'
            }`}>
              {menu.stock <= 0 ? 'Habis' : `${menu.stock}`}
            </div>
          )
        )}

        <div className="absolute inset-0 bg-black/0 group-active:bg-black/5 transition-colors" />
      </div>

      <div className="px-0.5 relative">
        <p className="font-black text-[11px] text-gray-900 leading-tight mb-0.5 truncate">{menu.name}</p>
        <div className="flex items-center justify-between">
          {activeVars ? (
            <p className="font-black text-[11px] text-blue-600">{vars.length} Pilihan</p>
          ) : (
            <p className="font-black text-[11px] text-[#001D3D]">Rp{displayPrice.toLocaleString('id-ID')}</p>
          )}

          {inCart ? (
            <div 
              onClick={e => e.stopPropagation()} 
              className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-0.5 shadow-xs"
            >
              <button 
                onClick={onMinus} 
                className="w-5 h-5 bg-gray-50 rounded flex items-center justify-center text-gray-600 active:scale-90"
              >
                <Minus size={10}/>
              </button>
              <span className="text-[10px] font-black w-4 text-center text-gray-900">{inCart.quantity}</span>
              <button 
                onClick={onPlus} 
                className="w-5 h-5 bg-[#001D3D] text-white rounded flex items-center justify-center active:scale-90"
              >
                <Plus size={10}/>
              </button>
            </div>
          ) : (
            <div className="w-6 h-6 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 group-hover:text-[#001D3D] group-hover:bg-blue-50 transition-all">
              <Plus size={14} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── ListItem Component (Exact same style as KatalogList.jsx) ───
function ListItem({ menu, variants, hasVars, onClick, inCart, onPlus, onMinus }) {
  const isOutOfStock = menu.trackStock && menu.stock <= 0
  const vars = variants || getMenuVariants(menu)
  const activeVars = hasVars !== undefined ? hasVars : vars.length > 0
  const displayPrice = menu.priceDineIn || menu.price || 0

  return (
    <div 
      onClick={onClick}
      className={`bg-white border border-gray-100 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-xs hover:shadow-md transition-shadow cursor-pointer ${isOutOfStock ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="w-12 h-12 bg-gray-50 rounded-xl overflow-hidden shrink-0 border border-gray-100 flex items-center justify-center">
          {menu.image ? (
            <img src={menu.image} alt={menu.name} className="w-full h-full object-cover"/>
          ) : (
            <Package size={20} className="text-gray-300"/>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-xs text-gray-900 truncate">{menu.name}</h3>
          <p className="text-[10px] text-gray-400 uppercase font-medium">{menu.categoryName || 'Menu'}</p>
          <div className="flex items-center gap-2 mt-0.5">
            {activeVars ? (
              <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-0.2 rounded-md">
                {vars.length} Varian
              </span>
            ) : (
              <span className="font-black text-xs text-[#001D3D]">
                Rp{displayPrice.toLocaleString('id-ID')}
              </span>
            )}
          </div>
        </div>
      </div>

      {inCart ? (
        <div 
          onClick={e => e.stopPropagation()} 
          className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-0.5 shadow-xs shrink-0"
        >
          <button onClick={onMinus} className="w-6 h-6 bg-gray-50 rounded flex items-center justify-center text-gray-600 active:scale-90"><Minus size={11}/></button>
          <span className="text-xs font-black w-4 text-center text-gray-900">{inCart.quantity}</span>
          <button onClick={onPlus} className="w-6 h-6 bg-[#001D3D] text-white rounded flex items-center justify-center active:scale-90"><Plus size={11}/></button>
        </div>
      ) : (
        <button 
          onClick={(e) => { e.stopPropagation(); onClick(); }}
          className="px-3.5 py-1.5 bg-[#001D3D] hover:bg-black text-white rounded-xl text-xs font-bold active:scale-95 transition-all cursor-pointer shrink-0"
        >
          + Tambah
        </button>
      )}
    </div>
  )
}
