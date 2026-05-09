import { useState, useEffect, useRef } from 'react'
import TopHeader from './components/TopHeader'
import BottomNav from './components/BottomNav'
import Calculator from './components/Calculator'
import KatalogList from './components/KatalogList'
import Sidebar from './components/Sidebar'
import Cart from './components/Cart'
import AddProduct from './pages/AddProduct'
import PaymentMethod from './pages/PaymentMethod'
import TransactionSuccess from './pages/TransactionSuccess'
import TransactionFailed from './pages/TransactionFailed'
import TransactionHistory from './pages/TransactionHistory'
import ProductManagement from './pages/ProductManagement'
import StoreManagement from './pages/StoreManagement'
import CustomerManagement from './pages/CustomerManagement'
import OnlineOrders from './pages/OnlineOrders'
import LoginPage from './pages/LoginPage'
import { fetchWithAuth } from './utils/api'
import { ShoppingCart, BellRing, X, LogOut, ChevronRight, AlertCircle, ArrowRight } from 'lucide-react'

const API = 'http://localhost:3001'

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  const [currentView, setCurrentView] = useState('main')
  const [activeTab, setActiveTab] = useState('katalog')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [lastTransaction, setLastTransaction] = useState(null)
  const [errorMessage, setErrorMessage] = useState(null)

  const [menus, setMenus] = useState([])
  const [categories, setCategories] = useState([])
  const [cartItems, setCartItems] = useState([])
  const [orderType, setOrderType] = useState('')
  const [orderNotes, setOrderNotes] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [loading, setLoading] = useState(true)

  // ─── Auth Session
  useEffect(() => {
    const token = localStorage.getItem('token')
    const user = localStorage.getItem('user')
    if (token && user) {
      setIsAuthenticated(true)
      setCurrentUser(JSON.parse(user))
    }
  }, [])

  const handleLogin = (user) => {
    setCurrentUser(user)
    setIsAuthenticated(true)
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setIsAuthenticated(false)
    setCurrentUser(null)
  }

  const [editingProduct, setEditingProduct] = useState(null)
  const [stockToasts, setStockToasts] = useState([])
  const [pendingOnlineOrders, setPendingOnlineOrders] = useState(0)
  const sseRef = useRef(null)
  const onlinePollRef = useRef(null)

  // ─── Poll Online Orders
  useEffect(() => {
    if (!isAuthenticated) return;
    const poll = async () => {
      try {
        const r = await fetchWithAuth('/api/online-orders/pending')
        if (r.ok) { const d = await r.json(); setPendingOnlineOrders(d.length) }
      } catch(e) {}
    }
    poll()
    onlinePollRef.current = setInterval(poll, 10000)
    return () => clearInterval(onlinePollRef.current)
  }, [isAuthenticated])

  // ─── SSE Realtime Alert
  useEffect(() => {
    if (!isAuthenticated) return;
    const eventSource = new EventSource(`${API}/api/alerts/stream`)
    sseRef.current = eventSource

    eventSource.onmessage = (event) => {
      try {
        const alertData = JSON.parse(event.data)
        if (alertData.type === 'LOW_STOCK' || alertData.type === 'OUT_OF_STOCK') {
          const id = Date.now()
          setStockToasts(prev => [{ ...alertData, id }, ...prev.slice(0, 3)])
          setTimeout(() => {
            setStockToasts(prev => prev.filter(t => t.id !== id))
          }, 8000)
          fetchWithAuth('/api/menus')
            .then(r => r.json())
            .then(data => setMenus(data))
            .catch(() => {})
        }
      } catch (e) { /* ignore non-json (ping) */ }
    }

    eventSource.onerror = () => {
      console.warn('[SSE] Connection lost, will retry...')
    }

    return () => eventSource.close()
  }, [isAuthenticated])

  // ─── Fetch Data
  const fetchData = async () => {
    if (!isAuthenticated) return;
    if (menus.length === 0) setLoading(true)
    try {
      const [menuRes, catRes] = await Promise.all([
        fetchWithAuth('/api/menus'),
        fetchWithAuth('/api/categories')
      ])
      if (menuRes.ok) setMenus(await menuRes.json())
      if (catRes.ok) setCategories(await catRes.json())
    } catch (err) {
      console.error('Fetch error', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isAuthenticated) {
      fetchData()
    }
  }, [currentView, isAuthenticated])

  // ─── Price Resolution
  const getActivePrice = (item, type) => {
    if (!type) return item.price
    if (type === 'Bawa pulang' && item.priceTakeaway) return item.priceTakeaway
    if (type === 'Pesan antar' && item.priceDelivery) return item.priceDelivery
    if (type === 'Makan di tempat' && item.priceDineIn) return item.priceDineIn
    return item.price
  }

  // ─── Cart Actions
  const handleAddToCart = (menu) => {
    const menuId = menu.id_menu || menu.id
    const existing = cartItems.find(i => (i.id_menu || i.id) === menuId)

    if (menu.trackStock) {
      const inCart = existing ? existing.quantity : 0
      if (inCart >= menu.stock) {
        const remaining = menu.stock - inCart
        if (!window.confirm(
          `Stok "${menu.name}" ${menu.stock <= 0 ? 'sudah habis' : `tersisa ${remaining}`}.\nTetap masukkan ke keranjang?`
        )) return
      }
    }

    if (existing) {
      setCartItems(cartItems.map(i =>
        (i.id_menu || i.id) === menuId ? { ...i, quantity: i.quantity + 1 } : i
      ))
    } else {
      setCartItems([...cartItems, {
        ...menu,
        quantity: 1,
        priceDefault: menu.price,
        priceTakeaway: menu.priceTakeaway || null,
        priceDelivery: menu.priceDelivery || null,
        priceDineIn: menu.priceDineIn || null,
      }])
    }
  }

  const handleAddManual = (amount, description) => {
    setCartItems([...cartItems, {
      id: `manual-${Date.now()}`,
      name: description || 'Pesanan Manual',
      price: amount,
      quantity: 1,
      isManual: true
    }])
  }

  const handleEditProduct = (product) => {
    setEditingProduct(product)
    setCurrentView('add-product')
  }

  const handleAddProduct = () => {
    setEditingProduct(null)
    setCurrentView('add-product')
  }

  // ─── Cart Totals
  const cartTotal = cartItems.reduce((acc, i) => {
    const price = i.isManual ? i.price : getActivePrice(i, orderType)
    return acc + (price * i.quantity)
  }, 0)
  const cartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0)

  // ─── Payment Success Handler
  const handlePaymentSuccess = async (data) => {
    try {
      const payload = {
        orderType: orderType || 'Makan di tempat',
        paymentType: data.method,
        totalAmount: cartTotal,
        notes: orderNotes,
        customerName: selectedCustomer ? selectedCustomer.name : 'Umum / Guest',
        items: cartItems.map(item => ({
          name: item.name,
          price: item.isManual ? item.price : getActivePrice(item, orderType),
          quantity: item.quantity
        })),
        cashierName: currentUser?.username || 'Kasir'
      }

      const res = await fetchWithAuth('/api/transactions', {
        method: 'POST',
        body: JSON.stringify(payload)
      })

      if (res.ok) {
        const saved = await res.json()
        setLastTransaction({ ...data, id_transaction: saved.id_transaction, queueNo: saved.queueNo, notes: saved.notes, items: cartItems })
        setCartItems([])
        setOrderType('')
        setOrderNotes('')
        setSelectedCustomer(null)
        setCurrentView('success')
      } else {
        const errData = await res.json().catch(() => ({}))
        setErrorMessage(errData.error || res.statusText)
        setCurrentView('failed')
      }
    } catch (err) {
      console.error('Transaction error', err)
      setErrorMessage('Kesalahan Jaringan. Pastikan server berjalan.')
      setCurrentView('failed')
    }
  }

  // ─── Views
  const isFullScreenView = ['payment', 'success', 'failed'].includes(currentView)

  const getViewTitle = () => {
    switch (currentView) {
      case 'main': return 'Soto Bening'
      case 'history': return 'Riwayat Transaksi'
      case 'products': return 'Kelola Produk'
      case 'store': return 'Kelola Toko'
      case 'customers': return 'Pelanggan'
      case 'online-orders': return 'Toko Online'
      case 'add-product': return editingProduct ? 'Ubah Produk' : 'Tambah Produk'
      case 'checkout': return 'Keranjang'
      default: return 'Soto Bening'
    }
  }

  const renderContent = () => {
    switch (currentView) {
      case 'add-product':
        return (
          <AddProduct
            initialData={editingProduct}
            onBack={() => setCurrentView('main')}
            categories={categories}
            onRefreshCategories={fetchData}
            hideHeader={true}
          />
        )
      case 'history':
        return (
          <TransactionHistory
            onBack={() => setCurrentView('main')}
            hideHeader={true}
          />
        )
      case 'products':
        return (
          <ProductManagement
            onBack={() => setCurrentView('main')}
            onEditProduct={(product) => {
              setEditingProduct(product)
              setCurrentView('add-product')
            }}
            onAddProduct={() => {
              setEditingProduct(null)
              setCurrentView('add-product')
            }}
            hideHeader={true}
          />
        )
      case 'store':
        return (
          <StoreManagement
            onBack={() => setCurrentView('main')}
            hideHeader={true}
          />
        )
      case 'customers':
        return (
          <CustomerManagement
            onBack={() => setCurrentView('main')}
            hideHeader={true}
          />
        )
      case 'online-orders':
        return (
          <OnlineOrders
            onBack={() => setCurrentView('main')}
            hideHeader={true}
          />
        )
      case 'checkout':
        return (
          <Cart
            cartItems={cartItems}
            setCartItems={setCartItems}
            orderType={orderType}
            setOrderType={setOrderType}
            orderNotes={orderNotes}
            setOrderNotes={setOrderNotes}
            selectedCustomer={selectedCustomer}
            setSelectedCustomer={setSelectedCustomer}
            getActivePrice={getActivePrice}
            onBack={() => setCurrentView('main')}
            onPay={() => setCurrentView('payment')}
          />
        )
      case 'payment':
        return (
          <PaymentMethod
            totalAmount={cartTotal}
            onBack={() => setCurrentView('checkout')}
            onSuccess={handlePaymentSuccess}
          />
        )
      case 'failed':
        return (
          <TransactionFailed
            error={errorMessage}
            onRetry={() => setCurrentView('payment')}
            onBack={() => setCurrentView('checkout')}
          />
        )
      case 'success':
        return (
          <TransactionSuccess
            transaction={lastTransaction}
            onNewOrder={() => setCurrentView('main')}
          />
        )
      default:
        return (
          <div className="flex flex-col h-full bg-white relative">
            {/* Desktop Tab Bar */}
            <div className="hidden md:flex shrink-0 p-2 bg-gray-50/50">
              <div className="flex-1 flex bg-gray-100 rounded-[1.5rem] p-1 border border-gray-200">
                {[
                  { id: 'katalog', label: 'Daftar Menu' },
                  { id: 'manual', label: 'Input Manual' },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={() => setActiveTab(id)}
                    className={`flex-1 py-3.5 text-[10px] font-black uppercase tracking-widest rounded-2xl transition-all ${
                      activeTab === id
                        ? 'bg-[#ffc300] text-[#001D3D] shadow-xl shadow-amber-400/10'
                        : 'text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <main className="flex-1 overflow-hidden relative">
              <div className={`h-full ${activeTab === 'katalog' ? 'block' : 'hidden'}`}>
                <KatalogList
                  menus={menus}
                  categories={categories}
                  loading={loading}
                  onAddProductClick={handleAddProduct}
                  onEditProductClick={handleEditProduct}
                  onAddToCart={handleAddToCart}
                />
              </div>
              <div className={`h-full bg-gray-50 ${activeTab === 'manual' ? 'flex flex-col' : 'hidden'}`}>
                <Calculator onAddManual={handleAddManual} />
              </div>
            </main>
          </div>
        )
    }
  }

  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />
  }

  return (
    <div className="app-container bg-white">
      {/* Sidebar */}
      {!isFullScreenView && (
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          currentView={currentView}
          onNavigate={(view) => setCurrentView(view)}
          onlineOrderCount={pendingOnlineOrders}
          onLogout={handleLogout}
          username={currentUser?.username}
        />
      )}

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0 bg-white">

        {/* Top Header */}
        {!isFullScreenView && (
          <TopHeader
            title={getViewTitle()}
            onMenuClick={() => setIsSidebarOpen(prev => !prev)}
            onCartClick={() => cartCount > 0 && setCurrentView('checkout')}
            cartCount={cartCount}
            onlineOrderCount={pendingOnlineOrders}
            onOnlineOrdersClick={() => setCurrentView('online-orders')}
          />
        )}

        {/* Main Content Area */}
        <main className={`flex-1 overflow-hidden bg-white ${isFullScreenView ? 'z-50' : ''} animate-in fade-in duration-500`}>
          {renderContent()}
        </main>

        {/* Compact Premium Cart Bar */}
        {cartCount > 0 && currentView === 'main' && (
          <div className="shrink-0 p-2 bg-gradient-to-t from-white via-white to-transparent pointer-events-none z-[150] fixed bottom-[4.5rem] left-0 right-0 max-w-md mx-auto">
            <button
              onClick={() => setCurrentView('checkout')}
              className="w-full bg-[#ffc300] text-[#001D3D] rounded-xl p-1 pl-4 pr-1 flex items-center justify-between shadow-2xl transition-all active:scale-[0.98] pointer-events-auto animate-in slide-in-from-bottom-10 duration-700 relative overflow-hidden group border border-amber-300"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-white/20 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2" />
              <div className="flex items-center gap-3 relative z-10">
                <div className="w-8 h-8 bg-[#001D3D] text-white rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform shadow-lg shadow-blue-900/10">
                  <ShoppingCart size={16} />
                </div>
                <div className="text-left">
                   <p className="text-[8px] font-black text-[#001D3D]/50 uppercase tracking-[0.2em] leading-none mb-1">{cartCount} Menu</p>
                   <p className="font-black text-sm tracking-tight leading-none">Rp{cartTotal.toLocaleString('id-ID')}</p>
                </div>
              </div>
              <div className="w-9 h-9 bg-[#001D3D] text-white rounded-lg flex items-center justify-center group-hover:bg-black transition-colors shadow-lg shadow-blue-900/10">
                <ArrowRight size={18} />
              </div>
            </button>
          </div>
        )}

        {/* Bottom Nav — mobile only, only on main view */}
        {currentView === 'main' && (
          <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
        )}

        {/* High-Fidelity Stock Alert Toasts */}
        {stockToasts.length > 0 && (
          <div className="fixed top-24 right-6 z-[200] flex flex-col gap-4 w-[320px] max-w-[calc(100vw-48px)]">
            {stockToasts.map(toast => {
              const isHabis = toast.stock <= 0
              const isKritis = toast.stock > 0 && toast.stock <= 2
              const bgClass = isHabis ? 'from-white to-rose-50' : isKritis ? 'from-white to-orange-50' : 'from-white to-amber-50'
              const accentColor = isHabis ? 'bg-rose-500 text-white' : isKritis ? 'bg-orange-500 text-white' : 'bg-amber-400 text-[#001D3D]'
              const textColor = 'text-[#001D3D]'
              const label = isHabis ? (toast.stock < 0 ? 'STOK MINUS' : 'STOK HABIS') : isKritis ? 'STOK KRITIS' : 'STOK RENDAH'

              return (
                <div key={toast.id} className={`bg-gradient-to-br ${bgClass} ${textColor} rounded-[2rem] p-5 shadow-2xl relative overflow-hidden border border-gray-100 animate-in slide-in-from-right duration-500`}>
                  <div className="absolute top-0 right-0 w-24 h-24 bg-white rounded-full blur-xl" />
                  
                  <button onClick={() => setStockToasts(prev => prev.filter(t => t.id !== toast.id))} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-full transition-all" aria-label="Tutup">
                    <X size={14} className="text-gray-400" />
                  </button>
                  
                  <div className="flex items-start gap-4 relative z-10 pr-6">
                    <div className={`${accentColor} p-3 rounded-2xl shadow-lg shadow-gray-200`}><BellRing size={20} /></div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 mb-1">{label}</p>
                      <h4 className="font-black text-base tracking-tight leading-tight truncate mb-2">{toast.name}</h4>
                      <div className="inline-flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100">
                         <span className="text-[10px] font-black uppercase text-gray-300">SISA:</span>
                         <span className="font-black text-lg leading-none">{toast.stock}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-4 h-1 bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full ${isHabis ? 'bg-rose-500' : 'bg-amber-400'} rounded-full shadow-sm`} style={{ animation: 'toastDrain 8s linear forwards' }} />
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <style>{`
          @keyframes toastDrain {
            from { width: 100%; }
            to { width: 0%; }
          }
          .app-container {
             font-family: 'Inter', sans-serif;
             -webkit-font-smoothing: antialiased;
          }
        `}</style>
      </div>
    </div>
  )
}

export default App
