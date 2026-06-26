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
import InstallPWA from './components/InstallPWA'
import { fetchWithAuth } from './utils/api'
import { ShoppingCart, BellRing, X, LogOut } from 'lucide-react'

const API = window.location.origin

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

  // ─── Fetch Data (With Stale-While-Revalidate Cache)
  const fetchData = async () => {
    if (!isAuthenticated) return;
    
    // 1. Baca dari cache (memori lokal) agar langsung tampil
    const cachedMenus = localStorage.getItem('menusCache');
    const cachedCategories = localStorage.getItem('categoriesCache');
    
    if (cachedMenus) setMenus(JSON.parse(cachedMenus));
    if (cachedCategories) setCategories(JSON.parse(cachedCategories));
    
    // Hanya tampilkan loading jika belum pernah ada cache sama sekali
    if (!cachedMenus || !cachedCategories) {
      setLoading(true);
    }
    
    try {
      // 2. Ambil data terbaru dari server di balik layar
      const [menuRes, catRes] = await Promise.all([
        fetchWithAuth('/api/menus'),
        fetchWithAuth('/api/categories')
      ]);
      
      if (menuRes.ok) {
        const freshMenus = await menuRes.json();
        const freshStr = JSON.stringify(freshMenus);
        // 3. Jika data server berbeda dengan cache, perbarui layar dan cache
        if (cachedMenus !== freshStr) {
          setMenus(freshMenus);
          localStorage.setItem('menusCache', freshStr);
        }
      }
      if (catRes.ok) {
        const freshCat = await catRes.json();
        const freshStr = JSON.stringify(freshCat);
        if (cachedCategories !== freshStr) {
          setCategories(freshCat);
          localStorage.setItem('categoriesCache', freshStr);
        }
      }
    } catch (err) {
      console.error('Fetch error', err);
    } finally {
      setLoading(false);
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
          `Peringatan: Stok "${menu.name}" ${menu.stock <= 0 ? 'sudah habis/minus' : `tinggal ${remaining} lagi`}.\n\nLanjutkan tambah ke keranjang?`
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

      console.log('[PAY] Sending payload:', JSON.stringify(payload))

      // Retry up to 2 times for network failures
      let res = null
      let lastErr = null
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const controller = new AbortController()
          const timeout = setTimeout(() => controller.abort(), 15000)
          res = await fetchWithAuth('/api/transactions', {
            method: 'POST',
            body: JSON.stringify(payload),
            signal: controller.signal
          })
          clearTimeout(timeout)
          console.log(`[PAY] Attempt ${attempt} status: ${res.status}`)
          break // success - exit retry loop
        } catch (fetchErr) {
          lastErr = fetchErr
          console.warn(`[PAY] Attempt ${attempt} failed:`, fetchErr.message)
          if (attempt < 2) await new Promise(r => setTimeout(r, 1000))
        }
      }

      if (!res) {
        throw lastErr || new Error('Semua percobaan gagal')
      }

      if (res.ok) {
        const saved = await res.json()
        console.log('[PAY] Transaction saved:', saved.id_transaction, 'Queue:', saved.queueNo)
        setLastTransaction({ ...data, id_transaction: saved.id_transaction, queueNo: saved.queueNo, notes: saved.notes, items: cartItems })
        setCartItems([])
        setOrderType('')
        setOrderNotes('')
        setSelectedCustomer(null)
        setCurrentView('success')
      } else {
        let errMsg = `Server Error (${res.status})`
        try {
          const errData = await res.json()
          errMsg = errData.error || errMsg
        } catch (_) {}
        console.error('[PAY] Server rejected:', errMsg)
        setErrorMessage(errMsg)
        setCurrentView('failed')
      }
    } catch (err) {
      console.error('[PAY] Transaction error:', err)
      const msg = err.name === 'AbortError'
        ? 'Koneksi timeout. Server terlalu lama merespons.'
        : 'Kesalahan Jaringan. Pastikan server berjalan.'
      setErrorMessage(msg)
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
          <div className="flex flex-col h-full">
            {/* Desktop Tab Bar */}
            <div className="hidden md:flex shrink-0 border-b border-gray-100 bg-white">
              {[
                { id: 'katalog', label: 'Katalog' },
                { id: 'manual', label: 'Manual' },
              ].map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex-1 py-3 text-sm font-bold border-b-2 transition-all ${
                    activeTab === id
                      ? 'border-[#001D3D] text-[#001D3D]'
                      : 'border-transparent text-gray-400 hover:text-gray-600'
                  }`}
                >
                  {label}
                </button>
              ))}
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
    <div className="app-container">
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

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">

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

        {/* Main Content — single active panel */}
        <main className={`flex-1 overflow-hidden bg-white ${isFullScreenView ? 'z-50' : ''}`}>
          {renderContent()}
        </main>

        {/* Cart Bar — only on main catalog/manual view */}
        {cartCount > 0 && currentView === 'main' && (
          <div className="shrink-0 px-3 py-2.5 border-t border-gray-100 bg-white">
            <button
              onClick={() => setCurrentView('checkout')}
              className="w-full bg-[#001D3D] hover:bg-[#002d5e] text-white rounded-xl py-3.5 px-5 flex items-center justify-between shadow-lg shadow-blue-900/20 transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="bg-white/15 p-1.5 rounded-lg">
                  <ShoppingCart size={18} />
                </div>
                <span className="font-bold text-sm">{cartCount} Item</span>
              </div>
              <span className="font-black text-sm">Rp{cartTotal.toLocaleString('id-ID')}</span>
            </button>
          </div>
        )}

        {/* Bottom Nav — mobile only, only on main view */}
        {currentView === 'main' && (
          <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
        )}

        {/* Stock Alert Toasts */}
        {stockToasts.length > 0 && (
          <div className="fixed top-16 right-3 z-[200] flex flex-col gap-2 w-[300px] max-w-[calc(100vw-24px)]">
            {stockToasts.map(toast => {
              const isHabis = toast.stock <= 0
              const isKritis = toast.stock > 0 && toast.stock <= 2
              const bgClass = isHabis ? 'from-red-600 to-red-700' : isKritis ? 'from-orange-500 to-orange-600' : 'from-amber-500 to-yellow-500'
              const label = isHabis ? (toast.stock < 0 ? 'STOK MINUS' : 'STOK HABIS') : isKritis ? 'STOK KRITIS' : 'STOK RENDAH'

              return (
                <div key={toast.id} className={`bg-gradient-to-br ${bgClass} text-white rounded-xl p-3.5 shadow-2xl relative overflow-hidden`}>
                  <button onClick={() => setStockToasts(prev => prev.filter(t => t.id !== toast.id))} className="absolute top-2 right-2 p-0.5 opacity-70 hover:opacity-100" aria-label="Tutup">
                    <X size={13} />
                  </button>
                  <div className="flex items-start gap-2.5 pr-4">
                    <div className="bg-white/20 p-1.5 rounded-lg shrink-0 mt-0.5"><BellRing size={16} /></div>
                    <div className="min-w-0">
                      <p className="text-[9px] font-black uppercase tracking-widest opacity-75 mb-0.5">{label}</p>
                      <p className="font-black text-[13px] leading-tight truncate">{toast.name}</p>
                      <p className="text-[11px] mt-0.5 opacity-90">Sisa: <span className="font-black text-base leading-none">{toast.stock}</span></p>
                    </div>
                  </div>
                  <div className="mt-2.5 h-0.5 bg-white/25 rounded-full overflow-hidden">
                    <div className="h-full bg-white/60 rounded-full" style={{ animation: 'toastDrain 8s linear forwards' }} />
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
        `}</style>
        <InstallPWA />
      </div>
    </div>
  )
}

export default App
