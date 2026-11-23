import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, User, Minus, Plus, Tag, Search, X, CheckCircle2, ReceiptText } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'
import UIModal from './UIModal'

export default function Cart({ 
  cartItems, 
  setCartItems, 
  orderType, 
  setOrderType, 
  orderNotes, 
  setOrderNotes, 
  selectedCustomer,
  setSelectedCustomer,
  getActivePrice, 
  onBack, 
  onPay,
  onSaveOpenBill,
  editingBill = null
}) {
  const [showCustomerModal, setShowCustomerModal] = useState(false)
  const [showOpenBillModal, setShowOpenBillModal] = useState(false)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [buyerName, setBuyerName] = useState('')
  const [customers, setCustomers] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [quickName, setQuickName] = useState('')

  const currentOrderType = orderType || 'Makan di tempat'

  useEffect(() => {
    if (!orderType && setOrderType) {
      setOrderType('Makan di tempat')
    }
  }, [orderType, setOrderType])

  useEffect(() => {
    if (showCustomerModal) {
      fetchCustomers()
    }
  }, [showCustomerModal])

  const fetchCustomers = async () => {
    setLoadingCustomers(true)
    try {
      const res = await fetchWithAuth('/api/customers')
      if (res.ok) setCustomers(await res.json())
    } catch (e) {
      console.error('Failed to fetch customers', e)
    } finally {
      setLoadingCustomers(false)
    }
  }

  const getItemPrice = (item) => {
    if (item.isManual) return item.price
    return getActivePrice ? getActivePrice(item, currentOrderType) : item.price
  }

  const subtotal = cartItems.reduce((sum, item) => sum + (getItemPrice(item) * item.quantity), 0)
  const total = subtotal

  const onUpdateQuantity = (id, delta) => {
    setCartItems(current =>
      current
        .map(item => {
          const itemId = item.cartItemId || item.id_menu || item.id
          if (itemId === id) {
            const newQ = item.quantity + delta
            return { ...item, quantity: Math.max(0, newQ) }
          }
          return item
        })
        .filter(item => item.quantity > 0)
    )
  }

  const onUpdateNotes = (id, notes) => {
    setCartItems(current =>
      current.map(item => {
        const itemId = item.cartItemId || item.id_menu || item.id
        if (itemId === id) {
          return { ...item, notes }
        }
        return item
      })
    )
  }

  const handleClear = () => {
    setShowClearConfirm(true)
  }

  const hasPriceVariant = (item) => {
    if (!currentOrderType || item.isManual) return false
    if (currentOrderType === 'Bawa pulang' && item.priceTakeaway) return item.priceTakeaway !== item.priceDefault
    if (currentOrderType === 'Pesan antar' && item.priceDelivery) return item.priceDelivery !== item.priceDefault
    if (currentOrderType === 'Makan di tempat' && item.priceDineIn) return item.priceDineIn !== item.priceDefault
    return false
  }

  const ORDER_TYPES = [
    { label: 'Makan di Tempat', value: 'Makan di tempat' },
    { label: 'Bawa Pulang', value: 'Bawa pulang' },
  ]

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (c.phone && c.phone.includes(searchQuery))
  )

  const handleSelectCustomer = (c) => {
    setSelectedCustomer(c)
    setShowCustomerModal(false)
  }

  const handleQuickCustomer = () => {
    if (!quickName.trim()) return
    setSelectedCustomer({ name: quickName.trim(), id_customer: 'quick' })
    setShowCustomerModal(false)
    setQuickName('')
  }

  return (
    <div className="flex flex-col h-full w-full bg-[#f8fafc] text-gray-900 font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 shrink-0 bg-white/80 backdrop-blur-xl border-b border-gray-200/60 shadow-[0_2px_15px_rgba(0,0,0,0.03)] pt-[env(safe-area-inset-top,0px)]">
        <div className="h-14 sm:h-16 px-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={onBack} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-full transition-colors text-gray-700 -ml-2" aria-label="Kembali">
              <ChevronLeft size={24} strokeWidth={2.5} />
            </button>
            <h1 className="font-black text-base sm:text-lg tracking-tight leading-normal py-0.5 text-gray-900 select-none">Detail Pesanan</h1>
          </div>
          <div>
            {cartItems.length > 0 && (
              <button onClick={handleClear} className="text-xs text-red-500 font-bold hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors">
                Hapus Semua
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-48 sm:pb-40">
        {/* Customer & Order Type Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 border-b border-gray-100">
          {/* Customer Button */}
          <button 
            onClick={() => setShowCustomerModal(true)}
            className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-5 border-b lg:border-b-0 lg:border-r border-gray-100 hover:bg-gray-50 active:bg-gray-100 transition-colors group"
          >
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 bg-blue-50 text-[#001D3D] rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <User size={20} />
              </div>
              <div className="text-left">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Pelanggan</p>
                <span className="font-bold text-base text-gray-800">
                  {selectedCustomer ? selectedCustomer.name : 'Umum / Guest'}
                </span>
              </div>
            </div>
            <ChevronRight size={20} className="text-gray-300" />
          </button>

          {/* Order Type */}
          <div className="px-6 py-5 bg-gray-50/30">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3">Tipe Pesanan <span className="text-red-400">*</span></p>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {ORDER_TYPES.map(type => (
                <button
                  key={type.value}
                  onClick={() => setOrderType(type.value)}
                  className={`px-5 py-2.5 rounded-xl text-xs font-black border transition-all shrink-0 flex items-center gap-2 ${
                    currentOrderType === type.value
                      ? 'bg-[#001D3D] border-[#001D3D] text-white shadow-lg shadow-blue-900/20 scale-105'
                      : 'bg-white border-gray-200 text-gray-500 hover:border-gray-400'
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
            {/* Global notes removed */}

            {currentOrderType && (
              <p className="text-[11px] text-[#001D3D] font-bold mt-3 flex items-center gap-1.5 opacity-80 bg-blue-50/50 w-fit px-2 py-1 rounded-md">
                <Tag size={10} />
                Harga untuk: {currentOrderType}
              </p>
            )}
          </div>
        </div>

        {/* Items */}
        <div className="px-4 sm:px-6 pt-4">
          <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4 px-2">Daftar Item ({cartItems.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {cartItems.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
                <p className="text-gray-400 font-bold">Keranjang kosong</p>
                <button onClick={onBack} className="mt-4 bg-[#001D3D] text-white px-6 py-2.5 rounded-xl font-black text-xs hover:bg-black transition-all">
                  Tambah Produk
                </button>
              </div>
            ) : (
              cartItems.map(item => {
                const itemId = item.cartItemId || item.id_menu || item.id
                const activePrice = getItemPrice(item)
                const defaultPrice = item.priceDefault || item.price
                const priceChanged = hasPriceVariant(item)

                return (
                  <div key={itemId} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <div className="min-w-0 pr-2">
                        <span className="font-bold text-base text-gray-800 leading-tight block truncate">{item.name}</span>
                        {item.variantName && (
                          <span className="inline-block mt-1 text-[10px] bg-blue-50 text-[#001D3D] font-black px-2 py-0.5 rounded-full border border-blue-100 uppercase tracking-wider">
                            Varian: {item.variantName}
                          </span>
                        )}
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-gray-400 font-medium">@Rp{activePrice.toLocaleString('id-ID')}</span>
                          {item.isManual && <span className="text-[10px] bg-amber-50 text-amber-600 font-black px-1.5 py-0.5 rounded-md">MANUAL</span>}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-black text-base text-[#001D3D]">
                          Rp{(activePrice * item.quantity).toLocaleString('id-ID')}
                        </p>
                        {priceChanged && (
                          <p className="text-[10px] text-gray-400 line-through">
                            Rp{(defaultPrice * item.quantity).toLocaleString('id-ID')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-gray-50 rounded-xl p-2 mb-2">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Kuantitas</p>
                      <div className="flex items-center bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <button
                          onClick={() => onUpdateQuantity(itemId, -1)}
                          className="w-10 h-10 flex items-center justify-center text-gray-500 hover:bg-red-50 hover:text-red-500 transition-colors active:scale-90"
                        >
                          <Minus size={16} strokeWidth={3} />
                        </button>
                        <div className="w-10 text-center font-black text-sm text-gray-800">
                          {item.quantity}
                        </div>
                        <button
                          onClick={() => onUpdateQuantity(itemId, 1)}
                          className="w-10 h-10 flex items-center justify-center text-gray-800 hover:bg-blue-50 hover:text-[#001D3D] transition-colors active:scale-90"
                        >
                          <Plus size={16} strokeWidth={3} />
                        </button>
                      </div>
                    </div>
                    
                    <div className="bg-white rounded-xl border border-gray-100 p-2">
                      <input 
                        type="text" 
                        value={item.notes || ''}
                        onChange={(e) => onUpdateNotes(itemId, e.target.value)}
                        placeholder="Catatan (opsional)..."
                        className="w-full bg-transparent text-xs outline-none text-gray-700 placeholder-gray-300"
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Summary Floating Bar */}
      {cartItems.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 p-2.5 sm:p-4 bg-gradient-to-t from-white via-white/95 to-transparent pointer-events-none z-20 pb-safe">
          <div className="max-w-5xl mx-auto pointer-events-auto">
            <div className="bg-white border border-gray-100 rounded-2xl sm:rounded-3xl shadow-2xl p-3.5 sm:p-6 flex flex-col sm:flex-row items-center gap-3 sm:gap-8">
              <div className="flex-1 w-full sm:w-auto grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-8 divide-x-0 sm:divide-x divide-gray-100">
                <div className="text-left">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5 sm:mb-1">Subtotal</p>
                  <p className="font-bold text-sm sm:text-base text-gray-800">Rp{subtotal.toLocaleString('id-ID')}</p>
                </div>
                <div className="text-left sm:pl-8">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5 sm:mb-1">Total Bayar</p>
                  <p className="font-black text-lg sm:text-xl text-[#001D3D]">Rp{total.toLocaleString('id-ID')}</p>
                </div>
              </div>
              
              <div className="w-full sm:w-auto shrink-0 flex flex-col gap-1.5 sm:gap-2">
                {!currentOrderType && (
                  <p className="text-[10px] text-amber-600 font-black text-center uppercase tracking-wider">
                    ⚠️ Pilih tipe pesanan
                  </p>
                )}
                {onSaveOpenBill && currentOrderType !== 'Makan di tempat' && (
                  <p className="text-[10px] text-amber-700 font-bold text-center bg-amber-50 border border-amber-200/70 rounded-lg px-2.5 py-1">
                    Open Bill khusus Makan di Tempat (Take Away wajib bayar di muka)
                  </p>
                )}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {onSaveOpenBill && (
                    <button
                      type="button"
                      onClick={() => {
                        if (currentOrderType !== 'Makan di tempat') return
                        const defaultName = editingBill?.customerName || (selectedCustomer?.name && selectedCustomer.name !== 'Umum / Guest' ? selectedCustomer.name : '')
                        setBuyerName(defaultName)
                        setShowOpenBillModal(true)
                      }}
                      disabled={cartItems.length === 0 || currentOrderType !== 'Makan di tempat'}
                      className={`py-3.5 sm:py-4 px-3 sm:px-4 rounded-xl sm:rounded-2xl font-black text-xs uppercase tracking-wider transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 sm:gap-2 border shrink-0 ${
                        cartItems.length > 0 && currentOrderType === 'Makan di tempat'
                          ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100 shadow-sm'
                          : 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                      }`}
                      title={
                        currentOrderType === 'Makan di tempat'
                          ? 'Simpan pesanan belum bayar (khusus Dine-In)'
                          : 'Open Bill hanya untuk pelanggan Makan di Tempat (Dine-In)'
                      }
                    >
                      <ReceiptText size={16} className={currentOrderType === 'Makan di tempat' ? 'text-amber-700' : 'text-gray-400'} />
                      <span>{editingBill ? 'Update Bill' : 'Open Bill'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!orderType && setOrderType) setOrderType('Makan di tempat')
                      onPay()
                    }}
                    disabled={!currentOrderType || cartItems.length === 0}
                    className={`flex-1 sm:w-56 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl font-black text-xs sm:text-sm uppercase tracking-widest transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 sm:gap-2 ${
                      currentOrderType && cartItems.length > 0
                        ? 'bg-[#001D3D] text-white shadow-xl shadow-blue-900/20 hover:bg-[#002d5e]'
                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    <span>Bayar Sekarang</span>
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Simpan Open Bill */}
      {showOpenBillModal && (
        <div className="fixed inset-0 bg-black/60 z-[350] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-md overflow-hidden shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-200 flex flex-col">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between shrink-0 bg-gray-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-amber-100 text-amber-900 rounded-xl flex items-center justify-center font-bold">
                  <ReceiptText size={20} />
                </div>
                <div>
                  <h3 className="font-black text-base text-gray-900 leading-tight">
                    {editingBill ? 'Perbarui Open Bill' : 'Simpan Open Bill (Bayar Nanti)'}
                  </h3>
                  <p className="text-[11px] text-gray-400">Pesanan disajikan terlebih dahulu, bayar belakangan</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowOpenBillModal(false)}
                className="p-1.5 hover:bg-gray-200 rounded-full text-gray-400"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Buyer Name Input */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Nama Pembeli <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="Masukkan nama pembeli..."
                  value={buyerName}
                  onChange={e => setBuyerName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      const finalName = buyerName.trim() || selectedCustomer?.name || 'Pelanggan'
                      setShowOpenBillModal(false)
                      onSaveOpenBill({
                        customerName: finalName,
                        orderType: orderType || 'Makan di tempat',
                        notes: orderNotes,
                        items: cartItems,
                        totalAmount: total
                      })
                    }
                  }}
                  className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-[#001D3D] focus:border-[#001D3D] transition-all"
                />
                <p className="text-[11px] text-gray-400 mt-1.5">
                  Beri nama pembeli agar pesanan dapat ditemukan dan diselesaikan dengan mudah nanti.
                </p>
              </div>

              {/* Order Summary Preview */}
              <div className="bg-amber-50/70 border border-amber-200/70 rounded-2xl p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-amber-900 font-bold">
                  <span>Jumlah Item:</span>
                  <span>{cartItems.reduce((acc, i) => acc + i.quantity, 0)} item</span>
                </div>
                <div className="flex justify-between text-amber-950 font-black text-sm pt-1 border-t border-amber-200/60">
                  <span>Total Tagihan:</span>
                  <span>Rp{total.toLocaleString('id-ID')}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-100 flex gap-2">
              <button
                type="button"
                onClick={() => setShowOpenBillModal(false)}
                className="flex-1 py-3 text-xs font-bold text-gray-600 hover:bg-gray-200 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const finalName = buyerName.trim() || selectedCustomer?.name || 'Pelanggan'
                  setShowOpenBillModal(false)
                  onSaveOpenBill({
                    customerName: finalName,
                    orderType: orderType || 'Makan di tempat',
                    notes: orderNotes,
                    items: cartItems,
                    totalAmount: total
                  })
                }}
                className="flex-1 py-3 bg-[#001D3D] hover:bg-[#002d5e] active:scale-95 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-md shadow-blue-900/20 transition-all"
              >
                Simpan Open Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Modal */}
      {showCustomerModal && (
        <div className="fixed inset-0 bg-black/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-gray-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-black text-xl text-gray-900 tracking-tight">Pilih Pelanggan</h3>
                <p className="text-xs text-gray-400 font-medium mt-0.5">Pilih dari daftar atau ketik nama tamu</p>
              </div>
              <button onClick={() => setShowCustomerModal(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400">
                <X size={24} />
              </button>
            </div>

            {/* Quick Name Input */}
            <div className="p-6 bg-gray-50/50 shrink-0">
              <div className="flex gap-2">
                <div className="flex-1 bg-white border border-gray-200 rounded-2xl px-4 py-3 flex items-center gap-3 shadow-sm focus-within:border-[#001D3D] focus-within:ring-2 focus-within:ring-blue-50 transition-all">
                  <User size={18} className="text-gray-300" />
                  <input 
                    type="text" 
                    placeholder="Ketik nama tamu baru.." 
                    className="flex-1 bg-transparent text-sm font-bold outline-none placeholder:font-normal"
                    value={quickName}
                    onChange={e => setQuickName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleQuickCustomer()}
                  />
                </div>
                <button 
                  onClick={handleQuickCustomer}
                  className="bg-[#001D3D] text-white px-5 rounded-2xl font-black text-xs uppercase tracking-wider active:scale-95 transition-all shadow-lg shadow-blue-900/20"
                >
                  SET
                </button>
              </div>
            </div>

            {/* Search Existing */}
            <div className="px-6 py-2 shrink-0">
              <div className="flex items-center gap-2 border-b border-gray-100 py-2">
                <Search size={16} className="text-gray-300" />
                <input 
                  type="text" 
                  placeholder="Cari dari database pelanggan.." 
                  className="flex-1 text-xs outline-none"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Customer List */}
            <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-3">
              {loadingCustomers ? (
                <div className="text-center py-10 text-gray-400 text-xs font-bold animate-pulse">Memuat database..</div>
              ) : filteredCustomers.length === 0 ? (
                <div className="text-center py-10 text-gray-400 text-xs">Pelanggan tidak ditemukan</div>
              ) : (
                <>
                  <button 
                    onClick={() => handleSelectCustomer(null)}
                    className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all ${
                      !selectedCustomer 
                        ? 'bg-blue-50 border-blue-200 ring-2 ring-blue-50' 
                        : 'bg-white border-gray-100 hover:border-gray-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                        <User size={18} className="text-gray-400" />
                      </div>
                      <div className="text-left">
                        <p className="font-black text-sm text-gray-900">Umum / Guest</p>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Pelanggan Default</p>
                      </div>
                    </div>
                    {!selectedCustomer && <CheckCircle2 size={20} className="text-[#001D3D]" />}
                  </button>

                  {filteredCustomers.map(c => (
                    <button 
                      key={c.id_customer}
                      onClick={() => handleSelectCustomer(c)}
                      className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all ${
                        selectedCustomer?.id_customer === c.id_customer 
                          ? 'bg-blue-50 border-blue-200 ring-2 ring-blue-50' 
                          : 'bg-white border-gray-100 hover:border-gray-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 text-left">
                        <div className="w-10 h-10 bg-[#001D3D]/5 rounded-full flex items-center justify-center">
                          <User size={18} className="text-[#001D3D]" />
                        </div>
                        <div>
                          <p className="font-black text-sm text-gray-900">{c.name}</p>
                          <p className="text-[10px] text-gray-400 font-bold tracking-tight">{c.phone || 'No phone'}</p>
                        </div>
                      </div>
                      {selectedCustomer?.id_customer === c.id_customer && <CheckCircle2 size={20} className="text-[#001D3D]" />}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal to Clear Cart */}
      {showClearConfirm && (
        <UIModal
          isOpen={showClearConfirm}
          type="confirm"
          title="Hapus Semua Pesanan?"
          message="Seluruh item yang ada di keranjang belanja akan dikosongkan."
          confirmText="Ya, Hapus Semua"
          cancelText="Batal"
          onConfirm={() => {
            setShowClearConfirm(false)
            setCartItems([])
            onBack()
          }}
          onCancel={() => setShowClearConfirm(false)}
        />
      )}
    </div>
  )
}
