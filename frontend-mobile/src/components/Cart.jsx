import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, User, Minus, Plus, Tag, Search, X, CheckCircle2, ClipboardList, Trash2, ShoppingCart, Sparkles, LayoutGrid, Info, ArrowRight } from 'lucide-react'
import { fetchWithAuth } from '../utils/api'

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
  onPay 
}) {
  const [showCustomerModal, setShowCustomerModal] = useState(false)
  const [customers, setCustomers] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [quickName, setQuickName] = useState('')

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
    return getActivePrice ? getActivePrice(item, orderType) : item.price
  }

  const subtotal = cartItems.reduce((sum, item) => sum + (getItemPrice(item) * item.quantity), 0)
  const total = subtotal

  const onUpdateQuantity = (id, delta) => {
    setCartItems(current =>
      current
        .map(item => {
          const itemId = item.id_menu || item.id
          if (itemId === id) {
            const newQ = item.quantity + delta
            return { ...item, quantity: Math.max(0, newQ) }
          }
          return item
        })
        .filter(item => item.quantity > 0)
    )
  }

  const handleClear = () => {
    if (window.confirm('Hapus semua pesanan dari keranjang?')) {
      setCartItems([])
      onBack()
    }
  }

  const hasPriceVariant = (item) => {
    if (!orderType || item.isManual) return false
    if (orderType === 'Bawa pulang' && item.priceTakeaway) return item.priceTakeaway !== item.priceDefault
    if (orderType === 'Pesan antar' && item.priceDelivery) return item.priceDelivery !== item.priceDefault
    if (orderType === 'Makan di tempat' && item.priceDineIn) return item.priceDineIn !== item.priceDefault
    return false
  }

  const ORDER_TYPES = [
    { label: 'Takeaway', value: 'Bawa pulang' },
    { label: 'Delivery', value: 'Pesan antar' },
    { label: 'Dine In', value: 'Makan di tempat' },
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
    <div className="flex flex-col h-full w-full bg-white text-gray-900 font-sans relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />

      {/* Header */}
      <header className="flex items-center gap-3 px-5 py-4 bg-white/80 backdrop-blur-md border-b border-gray-100 shrink-0 sticky top-0 z-[100] safe-top">
        <button onClick={onBack} className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 rounded-xl transition-all active:scale-90 -ml-1" aria-label="Back">
          <ChevronLeft size={24} strokeWidth={2.5} className="text-[#001D3D]" />
        </button>
        <div className="flex flex-col flex-1">
           <h1 className="font-black text-lg tracking-tighter text-[#001D3D] leading-none mb-1">Checkout Summary</h1>
           <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest leading-none">{cartItems.length} Products in Basket</p>
        </div>
        {cartItems.length > 0 && (
          <button onClick={handleClear} className="w-10 h-10 flex items-center justify-center text-rose-500 hover:bg-rose-50 rounded-xl transition-all active:scale-90">
            <Trash2 size={20} />
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-48 relative z-10">
        {/* Main Control Panel */}
        <div className="p-6 space-y-6">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Customer Selector */}
              <div 
                onClick={() => setShowCustomerModal(true)}
                className="bg-white rounded-[2rem] p-6 border border-gray-100 shadow-sm hover:shadow-2xl hover:border-[#001D3D] transition-all cursor-pointer group relative overflow-hidden"
              >
                 <div className="absolute top-0 right-0 w-20 h-20 bg-blue-50/50 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2" />
                 <div className="flex items-center justify-between mb-5 relative z-10">
                    <div className="w-11 h-11 bg-blue-50 rounded-xl flex items-center justify-center text-[#001D3D] group-hover:bg-[#001D3D] group-hover:text-white transition-all duration-500 shadow-xl shadow-blue-900/5">
                       <User size={22} />
                    </div>
                    <div className="text-[9px] font-black text-gray-300 uppercase tracking-[0.3em]">Customer Info</div>
                 </div>
                 <div className="flex items-center justify-between relative z-10">
                    <div className="flex-1 min-w-0 pr-4">
                       <h3 className="font-black text-lg text-[#001D3D] tracking-tighter truncate">
                         {selectedCustomer ? selectedCustomer.name : 'Guest Transaction'}
                       </h3>
                       <p className="text-[9px] font-bold text-gray-300 uppercase tracking-widest mt-1">Tap to change identity</p>
                    </div>
                    <ChevronRight size={18} className="text-gray-200 group-hover:text-[#001D3D] group-hover:translate-x-1 transition-all" />
                 </div>
              </div>

              {/* Order Type Selector */}
              <div className="bg-gray-50/50 rounded-[2rem] p-6 border border-gray-100 relative overflow-hidden">
                 <div className="absolute top-0 right-0 w-20 h-20 bg-white rounded-full blur-2xl" />
                 <div className="flex items-center gap-3 mb-5 relative z-10">
                    <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-[#001D3D] shadow-sm">
                       <LayoutGrid size={18} />
                    </div>
                    <p className="text-[9px] font-black text-[#001D3D] uppercase tracking-[0.3em]">Service Type</p>
                 </div>
                 <div className="grid grid-cols-3 gap-2 relative z-10">
                    {ORDER_TYPES.map(type => (
                      <button
                        key={type.value}
                        onClick={() => setOrderType(type.value)}
                        className={`py-3 rounded-xl text-[8px] font-black uppercase tracking-[0.1em] border-2 transition-all duration-300 ${
                          orderType === type.value
                            ? 'bg-[#001D3D] border-[#001D3D] text-white shadow-xl shadow-blue-900/20 scale-105'
                            : 'bg-white border-gray-100 text-gray-400 hover:border-gray-300'
                        }`}
                      >
                        {type.label}
                      </button>
                    ))}
                 </div>
              </div>
           </div>

           {/* Notes & Summary Card */}
           <div className="bg-white rounded-[2rem] p-6 border border-gray-100 shadow-sm relative overflow-hidden">
              <div className="absolute bottom-0 right-0 w-24 h-24 bg-gray-50 rounded-full blur-3xl opacity-50" />
              <div className="flex items-center gap-3 mb-5 relative z-10">
                 <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-[#001D3D] border border-gray-100 shadow-sm">
                    <ClipboardList size={20} />
                 </div>
                 <div>
                    <h3 className="font-black text-sm text-[#001D3D] tracking-tighter">Kitchen Instructions</h3>
                    <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest mt-0.5">Custom order notes for chef</p>
                 </div>
              </div>
              <textarea
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Ex: No onions, spicy extra, less sugar.."
                className="w-full bg-gray-50/50 border-2 border-gray-50 rounded-xl px-6 py-4 text-sm font-black text-[#001D3D] focus:bg-white focus:border-[#001D3D] focus:ring-4 focus:ring-blue-900/5 transition-all outline-none resize-none placeholder-gray-200 relative z-10"
                rows="2"
              />
           </div>
        </div>

        {/* Item List Header */}
        <div className="px-10 mt-8 flex items-center justify-between mb-8">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-[#001D3D] rounded-[1rem] flex items-center justify-center text-white shadow-xl shadow-blue-900/10">
                 <ShoppingCart size={20} />
              </div>
              <h2 className="text-[12px] font-black text-[#001D3D] uppercase tracking-[0.4em]">Itemized Billing</h2>
           </div>
           <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 rounded-full">
              <Sparkles size={12} className="text-[#001D3D]" />
              <span className="text-[10px] font-black text-[#001D3D] uppercase tracking-widest">{cartItems.length} Products</span>
           </div>
        </div>

        {/* Items List */}
        <div className="px-6 space-y-4">
          {cartItems.length === 0 ? (
            <div className="py-32 text-center bg-gray-50/50 rounded-[3rem] border-2 border-dashed border-gray-100 animate-in fade-in zoom-in-95 duration-700">
              <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center mx-auto mb-8 shadow-xl shadow-blue-900/5">
                <ShoppingCart size={42} className="text-gray-100" />
              </div>
              <h3 className="text-base font-black text-gray-300 uppercase tracking-[0.3em] mb-8">Basket is Empty</h3>
              <button onClick={onBack} className="bg-[#001D3D] text-white px-10 py-5 rounded-[2rem] font-black text-[11px] uppercase tracking-[0.3em] hover:scale-105 transition-all shadow-2xl shadow-blue-900/30 active:scale-95 flex items-center gap-3 mx-auto">
                <ChevronLeft size={18} /> BACK TO CATALOG
              </button>
            </div>
          ) : (
            cartItems.map(item => {
              const itemId = item.id_menu || item.id
              const activePrice = getItemPrice(item)
              const defaultPrice = item.priceDefault || item.price
              const priceChanged = hasPriceVariant(item)

              return (
                <div key={itemId} className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm hover:shadow-2xl hover:border-blue-50 transition-all duration-500 animate-in slide-in-from-bottom-8 duration-700 group relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-20 h-20 bg-gray-50 rounded-full blur-xl translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
                  
                  <div className="flex justify-between items-start mb-6 relative z-10">
                    <div className="min-w-0 pr-4">
                      <h4 className="font-black text-lg text-[#001D3D] tracking-tighter leading-tight mb-2 truncate group-hover:translate-x-1 transition-transform duration-300">{item.name}</h4>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="bg-blue-50/50 px-3 py-1.5 rounded-lg border border-blue-100/30 flex items-center gap-1.5">
                           <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Rate:</span>
                           <span className="text-[11px] font-black text-[#001D3D]">Rp{activePrice.toLocaleString('id-ID')}</span>
                        </div>
                        {item.isManual && <span className="text-[9px] bg-amber-400 text-[#001D3D] font-black px-3 py-1.5 rounded-lg uppercase tracking-widest">Custom Entry</span>}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest mb-1.5">Item Total</p>
                      <p className="font-black text-xl text-[#001D3D] tracking-tighter leading-none">
                        Rp{(activePrice * item.quantity).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between bg-gray-50/80 backdrop-blur-sm rounded-xl p-1.5 pl-5 border border-gray-100 relative z-10">
                    <div className="flex items-center gap-2.5">
                       <Info size={14} className="text-blue-300" />
                       <div className="flex flex-col">
                          <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Quantity</p>
                          {item.trackStock && (
                            <span className="text-[8px] font-black text-emerald-500 uppercase">Avail: {item.stock}</span>
                          )}
                       </div>
                    </div>
                    <div className="flex items-center bg-white rounded-lg border border-gray-100 shadow-xl shadow-black/5 overflow-hidden ring-4 ring-black/5">
                      <button
                        onClick={() => onUpdateQuantity(itemId, -1)}
                        className="w-11 h-11 flex items-center justify-center text-gray-300 hover:bg-rose-50 hover:text-rose-500 transition-all active:scale-75"
                      >
                        <Minus size={18} strokeWidth={3} />
                      </button>
                      <div className="w-10 text-center font-black text-base text-[#001D3D] tracking-tighter">
                        {item.quantity}
                      </div>
                      <button
                        onClick={() => onUpdateQuantity(itemId, 1)}
                        className="w-11 h-11 flex items-center justify-center text-[#001D3D] hover:bg-emerald-50 hover:text-emerald-500 transition-all active:scale-75"
                      >
                        <Plus size={18} strokeWidth={3} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Modern Floating Checkout Bar */}
      {cartItems.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white/90 to-transparent pointer-events-none z-[150]">
          <div className="max-lg mx-auto pointer-events-auto">
            <div className="bg-[#ffc300] rounded-[2rem] shadow-2xl p-7 text-[#001D3D] relative overflow-hidden animate-in slide-in-from-bottom-12 duration-1000 border border-amber-300">
               <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full blur-3xl translate-x-1/2 -translate-y-1/2 animate-pulse" />
               
               <div className="flex flex-col gap-6 relative z-10">
                  <div className="flex justify-between items-end border-b border-[#001D3D]/10 pb-6">
                     <div className="text-left">
                        <p className="text-[10px] font-black text-[#001D3D]/60 uppercase tracking-[0.4em] mb-2">Payable Amount</p>
                        <h2 className="text-3xl font-black tracking-tighter leading-none">Rp{total.toLocaleString('id-ID')}</h2>
                     </div>
                     <div className="text-right flex flex-col items-end">
                        <div className="flex items-center gap-2 text-[10px] font-black text-[#001D3D]/60 uppercase tracking-widest mb-2">
                           <LayoutGrid size={12} />
                           <span>{cartItems.length} Items</span>
                        </div>
                        {orderType ? (
                          <div className="bg-[#001D3D] text-white px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.2em] flex items-center gap-1.5 shadow-xl shadow-blue-900/20">
                             <CheckCircle2 size={12} className="text-amber-400" />
                             {orderType}
                          </div>
                        ) : (
                          <div className="bg-rose-500 text-white px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.2em] flex items-center gap-1.5 animate-pulse shadow-lg shadow-rose-500/20">
                             <Info size={12} />
                             Select Type
                          </div>
                        )}
                     </div>
                  </div>
                  
                  {!orderType ? (
                    <div className="flex items-center justify-center gap-3 bg-[#001D3D]/5 p-4 rounded-xl border border-[#001D3D]/10">
                       <Tag size={16} className="text-[#001D3D]" />
                       <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#001D3D]/60">Select order type to proceed</p>
                    </div>
                  ) : (
                    <button
                      onClick={onPay}
                      className="w-full py-5 bg-[#001D3D] text-white rounded-2xl font-black text-sm uppercase tracking-[0.3em] shadow-2xl shadow-blue-900/30 transition-all active:scale-[0.98] hover:bg-black flex items-center justify-center gap-4 group"
                    >
                      PROCEED TO PAYMENT
                      <ArrowRight size={20} className="group-hover:translate-x-2 transition-transform duration-500" />
                    </button>
                  )}
               </div>
            </div>
          </div>
        </div>
      )}

      {/* Customer Selection Modern Modal */}
      {showCustomerModal && (
        <div className="fixed inset-0 bg-[#001D3D]/60 z-[500] flex items-end justify-center backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setShowCustomerModal(false)}>
          <div className="bg-white rounded-t-[4rem] w-full max-w-md h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-in slide-in-from-bottom duration-700" onClick={e => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="p-10 pb-6 shrink-0 flex items-start justify-between">
              <div>
                <h3 className="font-black text-3xl text-[#001D3D] tracking-tighter">Customer Audit</h3>
                <p className="text-[10px] text-gray-300 font-black uppercase tracking-[0.4em] mt-2">Identify Transaction Owner</p>
              </div>
              <button onClick={() => setShowCustomerModal(false)} className="w-14 h-14 flex items-center justify-center bg-gray-50 text-gray-400 hover:text-[#001D3D] rounded-2xl transition-all active:scale-90 shadow-sm">
                <X size={28} />
              </button>
            </div>

            {/* Quick Guest Entry Section */}
            <div className="px-10 py-6 shrink-0">
               <div className="bg-gray-50/50 rounded-[2.5rem] p-3 flex gap-3 border-2 border-gray-50 shadow-inner group focus-within:border-[#001D3D] focus-within:bg-white transition-all duration-500">
                  <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-gray-300 group-focus-within:text-[#001D3D] shadow-sm transition-colors">
                     <User size={24} />
                  </div>
                  <input 
                    type="text" 
                    placeholder="Quick Guest Name / Table ID.." 
                    className="flex-1 bg-transparent text-lg font-black outline-none placeholder:text-gray-200 text-[#001D3D]"
                    value={quickName}
                    onChange={e => setQuickName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleQuickCustomer()}
                  />
                  <button 
                    onClick={handleQuickCustomer}
                    className="bg-[#001D3D] text-white w-14 h-14 flex items-center justify-center rounded-2xl transition-all active:scale-90 shadow-2xl shadow-blue-900/30 group/btn"
                  >
                    <CheckCircle2 size={24} className="group-hover/btn:scale-110 transition-transform" />
                  </button>
               </div>
            </div>

            {/* Advanced Search Panel */}
            <div className="px-10 py-4 shrink-0">
               <div className="flex items-center gap-4 bg-white border border-gray-100 rounded-[1.5rem] px-6 py-4 group focus-within:ring-4 focus-within:ring-blue-900/5 transition-all">
                  <Search size={22} className="text-gray-300 group-focus-within:text-[#001D3D] transition-colors" />
                  <input 
                    type="text" 
                    placeholder="Search database records.." 
                    className="flex-1 text-base font-black outline-none placeholder:text-gray-200 text-[#001D3D]"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
               </div>
            </div>

            {/* Premium Scrollable Registry */}
            <div className="flex-1 overflow-y-auto no-scrollbar px-10 py-6 space-y-4">
              {loadingCustomers ? (
                <div className="flex flex-col items-center justify-center py-24 opacity-50">
                   <div className="w-12 h-12 border-4 border-gray-50 border-t-[#001D3D] rounded-full animate-spin mb-6" />
                   <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#001D3D]">Synchronizing Registry...</p>
                </div>
              ) : filteredCustomers.length === 0 ? (
                <div className="py-24 text-center">
                   <div className="w-24 h-24 bg-gray-50 rounded-[3rem] flex items-center justify-center mx-auto mb-8 shadow-inner">
                      <Search size={42} className="text-gray-200" />
                   </div>
                   <h4 className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-300">No Records Found</h4>
                </div>
              ) : (
                <div className="space-y-4 pb-12">
                  <button 
                    onClick={() => handleSelectCustomer(null)}
                    className={`w-full flex items-center justify-between p-6 rounded-[2.5rem] border-2 transition-all duration-500 ${
                      !selectedCustomer 
                        ? 'bg-[#001D3D] border-[#001D3D] text-white shadow-2xl shadow-blue-900/30' 
                        : 'bg-white border-gray-50 hover:border-gray-200 text-gray-400'
                    }`}
                  >
                    <div className="flex items-center gap-5">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors ${!selectedCustomer ? 'bg-white/10' : 'bg-gray-50'}`}>
                        <User size={24} />
                      </div>
                      <div className="text-left">
                        <p className={`text-lg font-black tracking-tighter leading-none mb-1.5 ${!selectedCustomer ? 'text-white' : 'text-[#001D3D]'}`}>Public / Guest</p>
                        <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${!selectedCustomer ? 'text-blue-200/50' : 'text-gray-300'}`}>Default Persona</p>
                      </div>
                    </div>
                    {!selectedCustomer && <CheckCircle2 size={24} className="text-emerald-400 animate-in zoom-in-50 duration-500" />}
                  </button>

                  <div className="pt-6">
                     <div className="flex items-center justify-between mb-6 px-4">
                        <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.5em]">Verified Members</p>
                        <Sparkles size={14} className="text-[#001D3D] opacity-20" />
                     </div>
                     <div className="space-y-4">
                       {filteredCustomers.map(c => (
                         <button 
                           key={c.id_customer}
                           onClick={() => handleSelectCustomer(c)}
                           className={`w-full flex items-center justify-between p-6 rounded-[2.5rem] border-2 transition-all duration-500 group ${
                             selectedCustomer?.id_customer === c.id_customer 
                               ? 'bg-[#001D3D] border-[#001D3D] text-white shadow-2xl shadow-blue-900/30' 
                               : 'bg-white border-gray-50 hover:border-[#001D3D] text-gray-400'
                           }`}
                         >
                           <div className="flex items-center gap-5 text-left">
                             <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500 ${selectedCustomer?.id_customer === c.id_customer ? 'bg-white/10' : 'bg-gray-50 group-hover:bg-blue-50'}`}>
                               <User size={24} className={selectedCustomer?.id_customer === c.id_customer ? 'text-white' : 'group-hover:text-[#001D3D]'} />
                             </div>
                             <div>
                               <p className={`text-lg font-black tracking-tighter leading-none mb-1.5 ${selectedCustomer?.id_customer === c.id_customer ? 'text-white' : 'text-[#001D3D]'}`}>{c.name}</p>
                               <p className={`text-[10px] font-black tracking-widest ${selectedCustomer?.id_customer === c.id_customer ? 'text-blue-200/50' : 'text-gray-300'}`}>{c.phone || 'REGISTRY ID: '+c.id_customer}</p>
                             </div>
                           </div>
                           {selectedCustomer?.id_customer === c.id_customer && <CheckCircle2 size={24} className="text-emerald-400 animate-in zoom-in-50 duration-500" />}
                         </button>
                       ))}
                     </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
