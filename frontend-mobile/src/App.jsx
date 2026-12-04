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
import OpenBills from './pages/OpenBills'
import InstallPWA from './components/InstallPWA'
import UIModal from './components/UIModal'
import { fetchWithAuth, API, isTokenExpired } from './utils/api'
import { saveSyncMeta } from './utils/offlineDb'
import { initNotificationAudio, playNewOrderSound, playLowStockSound, playOutOfStockSound } from './utils/notificationSound'
import { ShoppingCart, BellRing, X, LogOut, AlertTriangle, ReceiptText } from 'lucide-react'
import {
  enqueueOfflineTransaction,
  enqueueOfflineOpenBillCreate,
  enqueueOfflineOpenBillUpdate,
  enqueueOfflineOpenBillCancel,
  mergeServerAndOfflineOpenBills,
  getCachedOpenBills,
  getOfflineQueueCount,
  getOfflineConflictCount,
  resolveOfflineConflict,
  isLocalBillId,
  hydrateOfflineStore,
  initOfflineSync,
  syncOfflineQueue
} from './utils/offlineQueue'

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return Boolean(localStorage.getItem('token') && localStorage.getItem('user'))
  })
  const [currentUser, setCurrentUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')) } catch(e) { return null }
  })
  const [currentView, setCurrentView] = useState(() => {
    const p = new URLSearchParams(window.location.search).get('view')
    return p || 'main'
  })
  const [activeTab, setActiveTab] = useState(() => {
    const p = new URLSearchParams(window.location.search).get('tab')
    return p || 'katalog'
  })
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [lastTransaction, setLastTransaction] = useState(() => {
    const p = new URLSearchParams(window.location.search)
    if (p.get('lastTx') === 'true') {
      return {
        id_transaction: 42,
        orderNo: 'TRX-101126042',
        queueNo: '08',
        method: 'Tunai (Cash)',
        timestamp: '10/11/2026, 11:45 WIB',
        notes: 'Kuah ekstra panas, sambal dipisah di mangkuk kecil',
        totalAmount: 58000,
        total: 58000,
        cashPaid: 100000,
        change: 42000,
        cash_paid: 100000,
        cash_change: 42000,
        customerName: 'Bpk. Bambang Sutrisno (Meja 04)',
        items: [
          { name: 'Soto Bening Daging Sapi Spesial', quantity: 2, price: 15000, subtotal: 30000 },
          { name: 'Soto Bening Daging Ayam', quantity: 1, price: 12000, subtotal: 12000 },
          { name: 'Es Teh Manis', quantity: 2, price: 5000, subtotal: 10000 },
          { name: 'Tempe Mendoan Gurih', quantity: 4, price: 1500, subtotal: 6000 }
        ]
      }
    }
    return null
  })
  const [errorMessage, setErrorMessage] = useState(null)

  const [menus, setMenus] = useState([])
  const [categories, setCategories] = useState([])
  const [cartItems, setCartItems] = useState([])
  const [orderType, setOrderType] = useState('Makan di tempat')
  const [orderNotes, setOrderNotes] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [openBills, setOpenBills] = useState([])
  const [activeOpenBill, setActiveOpenBill] = useState(null)
  const [editingBillId, setEditingBillId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uiModal, setUiModal] = useState(null)
  const [offlineCount, setOfflineCount] = useState(getOfflineQueueCount())
  const [conflictCount, setConflictCount] = useState(getOfflineConflictCount())
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))



  // ─── Auth Session
  useEffect(() => {
    const token = localStorage.getItem('token')
    const user = localStorage.getItem('user')
    if (token && user) {
      if (isTokenExpired(token)) {
        console.warn('[AUTH] Stored token has expired. Clearing local session.')
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        setIsAuthenticated(false)
        setCurrentUser(null)
      } else {
        setIsAuthenticated(true)
        setCurrentUser(JSON.parse(user))
      }
    } else {
      setIsAuthenticated(false)
      setCurrentUser(null)
    }
  }, [])

  // ─── Query Param Handler for Direct Navigation & Verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const viewParam = params.get('view')
    if (viewParam) setCurrentView(viewParam)
    const tabParam = params.get('tab')
    if (tabParam) setActiveTab(tabParam)
    if (params.get('cart') === 'true') {
      setCartItems([
        { cartItemId: 1, id_menu: 1, name: 'Soto Bening Daging Sapi Spesial', price: 15000, quantity: 2, priceDineIn: 15000 },
        { cartItemId: 2, id_menu: 2, name: 'Soto Bening Daging Ayam', price: 12000, quantity: 1, priceDineIn: 12000 },
        { cartItemId: 3, id_menu: 3, name: 'Es Teh Manis', price: 5000, quantity: 2, priceDineIn: 5000 },
        { cartItemId: 5, id_menu: 5, name: 'Tempe Mendoan Gurih', price: 1500, quantity: 4, priceDineIn: 1500 }
      ])
      setOrderType('Makan di tempat')
      setOrderNotes('Kuah ekstra panas, sambal dipisah di mangkuk kecil')
    }
    if (params.get('lastTx') === 'true') {
      setLastTransaction({
        id_transaction: 42,
        orderNo: 'TRX-101126042',
        queueNo: '08',
        method: 'Tunai (Cash)',
        timestamp: '10/11/2026, 11:45 WIB',
        notes: 'Kuah ekstra panas, sambal dipisah di mangkuk kecil',
        totalAmount: 58000,
        total: 58000,
        cashPaid: 100000,
        change: 42000,
        cash_paid: 100000,
        cash_change: 42000,
        customerName: 'Bpk. Bambang Sutrisno (Meja 04)',
        items: [
          { name: 'Soto Bening Daging Sapi Spesial', quantity: 2, price: 15000, subtotal: 30000 },
          { name: 'Soto Bening Daging Ayam', quantity: 1, price: 12000, subtotal: 12000 },
          { name: 'Es Teh Manis', quantity: 2, price: 5000, subtotal: 10000 },
          { name: 'Tempe Mendoan Gurih', quantity: 4, price: 1500, subtotal: 6000 }
        ]
      })
    }
  }, [])

  // ─── Listen for Session Expired Events
  useEffect(() => {
    const handleSessionExpired = (e) => {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      setUiModal({
        type: 'session_expired',
        title: 'Sesi Login Telah Berakhir',
        message: e.detail?.message || 'Token otentikasi kasir telah kedaluwarsa. Silakan masuk kembali.',
        confirmText: 'Masuk Kembali',
        preventDismiss: true,
        onConfirm: () => {
          setUiModal(null)
          setIsAuthenticated(false)
          setCurrentUser(null)
          setCartItems([])
          setSelectedCustomer(null)
          setActiveOpenBill(null)
          setEditingBillId(null)
          setCurrentView('main')
        }
      })
    }

    window.addEventListener('app:session-expired', handleSessionExpired)
    return () => window.removeEventListener('app:session-expired', handleSessionExpired)
  }, [])

  const handleLogin = (user) => {
    setCurrentUser(user)
    setIsAuthenticated(true)
    saveSyncMeta(API, localStorage.getItem('token') || '').catch(() => {})
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    saveSyncMeta(API, '').catch(() => {})
    setIsAuthenticated(false)
    setCurrentUser(null)
  }

  const [editingProduct, setEditingProduct] = useState(null)
  const [stockToasts, setStockToasts] = useState([])
  const [pendingOnlineOrders, setPendingOnlineOrders] = useState(0)
  const [stockAlertModal, setStockAlertModal] = useState(null)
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

  // ─── Unlock Web Audio Context pada interaksi pertama kasir
  useEffect(() => {
    return initNotificationAudio()
  }, [])

  // ─── PWA Back Button Handler: kembali ke halaman sebelumnya & konfirmasi keluar di halaman utama
  const [showExitModal, setShowExitModal] = useState(false)
  const viewHistoryRef = useRef(['main'])
  const currentViewRef = useRef(currentView)
  const isPoppingRef = useRef(false)
  const allowExitRef = useRef(false)

  useEffect(() => {
    const prev = currentViewRef.current
    currentViewRef.current = currentView

    if (!isAuthenticated) return
    if (isPoppingRef.current) {
      isPoppingRef.current = false
      return
    }
    if (prev !== currentView) {
      viewHistoryRef.current.push(currentView)
      window.history.pushState({ pwaView: currentView }, '', window.location.href)
    }
  }, [currentView, isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) return
    // Pasang guard state awal agar tombol Back pertama di PWA tidak langsung menutup aplikasi
    window.history.replaceState({ pwaRoot: true, pwaView: 'main' }, '', window.location.href)
    window.history.pushState({ pwaGuard: true, pwaView: 'main' }, '', window.location.href)

    const handlePopState = () => {
      if (allowExitRef.current) return

      if (currentViewRef.current !== 'main') {
        // Kembali ke halaman sebelumnya di dalam aplikasi
        const stack = viewHistoryRef.current
        if (stack.length > 1) {
          stack.pop()
        }
        const prevView = stack[stack.length - 1] || 'main'
        isPoppingRef.current = true
        setCurrentView(prevView)
        if (prevView === 'main') {
          window.history.pushState({ pwaGuard: true, pwaView: 'main' }, '', window.location.href)
        }
      } else {
        // Sudah di halaman utama: tahan keluar & tampilkan pop-up konfirmasi
        window.history.pushState({ pwaGuard: true, pwaView: 'main' }, '', window.location.href)
        setShowExitModal(true)
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [isAuthenticated])

  // ─── SSE Realtime Alert
  useEffect(() => {
    if (!isAuthenticated) return;
    const token = localStorage.getItem('token') || ''
    const eventSource = new EventSource(`${API}/api/alerts/stream?token=${encodeURIComponent(token)}`)
    sseRef.current = eventSource

    eventSource.onmessage = (event) => {
      try {
        const alertData = JSON.parse(event.data)
        if (alertData.type === 'NEW_ONLINE_ORDER') {
          playNewOrderSound()
          const id = Date.now()
          setStockToasts(prev => [{
            id,
            type: 'NEW_ONLINE_ORDER',
            name: `Pesanan Baru #${alertData.orderNo || ''}`,
            statusLabel: `${alertData.customerName || 'Pelanggan'} · Rp${Number(alertData.totalAmount || 0).toLocaleString('id-ID')}`,
            statusEmoji: '🛍️',
            stock: null
          }, ...prev.slice(0, 3)])
          setTimeout(() => {
            setStockToasts(prev => prev.filter(t => t.id !== id))
          }, 9000)
          fetchWithAuth('/api/online-orders/pending')
            .then(r => r.ok ? r.json() : [])
            .then(d => setPendingOnlineOrders(d.length))
            .catch(() => {})
        } else if (alertData.type === 'LOW_STOCK' || alertData.type === 'OUT_OF_STOCK' || alertData.type === 'RESTOCK') {
          if (alertData.type === 'OUT_OF_STOCK') {
            playOutOfStockSound()
          } else if (alertData.type === 'LOW_STOCK') {
            playLowStockSound()
          }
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

  // ─── Offline Queue Auto-Sync Listener (IndexedDB + Background Sync + Conflict Resolution)
  useEffect(() => {
    const handleOnlineStatus = () => setIsOnline(navigator.onLine)
    const handleQueueChange = (e) => {
      setOfflineCount(e.detail?.count ?? getOfflineQueueCount())
      setConflictCount(e.detail?.conflictCount ?? getOfflineConflictCount())
    }
    const handleSyncComplete = (e) => {
      const { syncedCount, newConflicts } = e.detail || {}
      if (newConflicts > 0) {
        setUiModal({
          type: 'warning',
          title: 'Konflik Sinkronisasi Terdeteksi',
          message: `${syncedCount > 0 ? `${syncedCount} operasi berhasil disinkronkan, namun ` : ''}${newConflicts} data mengalami konflik dengan server (misalnya Open Bill diubah atau dilunasi di perangkat lain). Buka tombol "Konflik" pada header untuk memilih resolusi.`,
          onConfirm: () => setUiModal(null)
        })
        fetchOpenBills()
      } else if (syncedCount > 0) {
        setUiModal({
          type: 'success',
          title: 'Sinkronisasi Otomatis Sukses',
          message: `${syncedCount} operasi offline (transaksi/Open Bill) berhasil disinkronkan dari IndexedDB ke server.`,
          onConfirm: () => setUiModal(null)
        })
        fetchOpenBills()
      }
    }

    window.addEventListener('online', handleOnlineStatus)
    window.addEventListener('offline', handleOnlineStatus)
    window.addEventListener('offline-queue-changed', handleQueueChange)
    window.addEventListener('offline-sync-completed', handleSyncComplete)

    const cleanupSync = initOfflineSync(fetchWithAuth, (result) => {
      console.log('[APP] Background/Auto sync completed:', result)
    })

    return () => {
      window.removeEventListener('online', handleOnlineStatus)
      window.removeEventListener('offline', handleOnlineStatus)
      window.removeEventListener('offline-queue-changed', handleQueueChange)
      window.removeEventListener('offline-sync-completed', handleSyncComplete)
      cleanupSync()
    }
  }, [])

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
        setMenus(freshMenus);
        localStorage.setItem('menusCache', JSON.stringify(freshMenus));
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
  const handleAddToCart = (menu, selectedVariant = null, variantOrderType = null) => {
    const isVariant = !!selectedVariant;
    const cartItemId = isVariant 
      ? `${menu.id_menu}_${selectedVariant.id || selectedVariant.name}`
      : (menu.id_menu || menu.id);

    const existing = cartItems.find(i => (i.cartItemId || i.id_menu || i.id) === cartItemId);

    const stockToCheck = isVariant && selectedVariant.stock !== null && selectedVariant.stock !== undefined && selectedVariant.stock !== ''
      ? Number(selectedVariant.stock)
      : menu.stock;

    if (menu.trackStock) {
      if (stockToCheck <= 0) {
        setStockAlertModal({
          title: 'Stok Habis / Minus',
          message: `Menu "${menu.name}${isVariant ? ` (${selectedVariant.name})` : ''}" sudah habis atau bernilai minus.`,
          items: [{ name: `${menu.name}${isVariant ? ` (${selectedVariant.name})` : ''}`, stock: stockToCheck }]
        });
      } else {
        const limit = menu.minStock > 0 ? menu.minStock : 5;
        if (stockToCheck <= limit) {
          setStockAlertModal({
            title: 'Stok Menipis',
            message: `Menu "${menu.name}${isVariant ? ` (${selectedVariant.name})` : ''}" memiliki stok yang tinggal sedikit.`,
            items: [{ name: `${menu.name}${isVariant ? ` (${selectedVariant.name})` : ''}`, stock: stockToCheck }]
          });
        }
      }
    }

    let itemPrice = menu.price;
    let itemPriceDineIn = menu.priceDineIn;
    let itemPriceTakeaway = menu.priceTakeaway;

    if (isVariant) {
      itemPrice = selectedVariant.price || selectedVariant.priceDineIn || menu.price;
      itemPriceDineIn = selectedVariant.priceDineIn || selectedVariant.price || menu.priceDineIn;
      itemPriceTakeaway = selectedVariant.priceTakeaway || selectedVariant.price || menu.priceTakeaway;
    }

    if (existing) {
      setCartItems(cartItems.map(i =>
        (i.cartItemId || i.id_menu || i.id) === cartItemId ? { ...i, quantity: i.quantity + 1 } : i
      ));
    } else {
      setCartItems([...cartItems, {
        ...menu,
        cartItemId,
        id_menu: menu.id_menu,
        name: isVariant ? `${menu.name} (${selectedVariant.name})` : menu.name,
        baseName: menu.name,
        variantName: isVariant ? selectedVariant.name : null,
        variantId: isVariant ? selectedVariant.id : null,
        quantity: 1,
        price: itemPrice,
        priceDefault: itemPrice,
        priceTakeaway: itemPriceTakeaway || null,
        priceDelivery: null,
        priceDineIn: itemPriceDineIn || null,
      }]);
    }

    if (variantOrderType) {
      setOrderType(variantOrderType === 'takeaway' ? 'Bawa pulang' : 'Makan di tempat');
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

  // ─── Open Bill Handlers (Offline-First via IndexedDB + Conflict Detection) ───
  const fetchOpenBills = async () => {
    await hydrateOfflineStore()
    if (!navigator.onLine) {
      setOpenBills(getCachedOpenBills())
      return
    }
    try {
      const res = await fetchWithAuth('/api/open-bills')
      if (res.ok) {
        const data = await res.json()
        const merged = await mergeServerAndOfflineOpenBills(Array.isArray(data) ? data : [])
        setOpenBills(merged)
      }
    } catch (err) {
      console.warn('Failed to fetch open bills, using IndexedDB cache:', err)
      setOpenBills(getCachedOpenBills())
    }
  }

  useEffect(() => {
    if (isAuthenticated) {
      fetchOpenBills()
      const interval = setInterval(fetchOpenBills, 12000)
      return () => clearInterval(interval)
    }
  }, [isAuthenticated])

  const handleSaveOpenBill = async (billData) => {
    const activeOrderType = billData.orderType || orderType || 'Makan di tempat'
    const payload = {
      orderType: activeOrderType,
      totalAmount: billData.totalAmount || cartTotal,
      items: (billData.items || cartItems).map(item => ({
        name: item.menuName || item.name,
        price: item.isManual ? item.price : getActivePrice(item, activeOrderType),
        quantity: item.quantity,
        notes: item.notes || null,
        id_menu: item.id_menu || undefined
      })),
      cashierName: currentUser?.username || 'Kasir',
      notes: billData.notes !== undefined ? billData.notes : orderNotes,
      customerName: billData.customerName || selectedCustomer?.name || 'Pelanggan Umum'
    }

    const saveOpenBillOffline = async (reason = '') => {
      console.warn('[OPEN-BILL] Saving Open Bill locally to IndexedDB:', reason)
      if (editingBillId) {
        await enqueueOfflineOpenBillUpdate(editingBillId, payload)
      } else {
        await enqueueOfflineOpenBillCreate(payload)
      }
      setOpenBills(getCachedOpenBills())
      setCartItems([])
      setOrderType('Makan di tempat')
      setOrderNotes('')
      setSelectedCustomer(null)
      setEditingBillId(null)
      setCurrentView('open-bills')
      setUiModal({
        type: 'info',
        title: editingBillId ? 'Perubahan Open Bill Disimpan Offline' : 'Open Bill Baru Disimpan Offline',
        message: 'Tagihan disimpan ke IndexedDB dan akan disinkronkan otomatis melalui Background Sync saat koneksi internet kembali pulih.',
        onConfirm: () => setUiModal(null)
      })
    }

    // Offline device or editing a bill that only exists locally so far
    if (!navigator.onLine || (editingBillId && isLocalBillId(editingBillId))) {
      await saveOpenBillOffline(!navigator.onLine ? 'Perangkat sedang offline' : 'Open Bill masih berstatus lokal')
      if (navigator.onLine) {
        syncOfflineQueue(fetchWithAuth).then(() => fetchOpenBills()).catch(() => {})
      }
      return
    }

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 8000)
      let res
      try {
        if (editingBillId) {
          res = await fetchWithAuth(`/api/open-bills/${editingBillId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
            signal: controller.signal
          })
        } else {
          res = await fetchWithAuth('/api/open-bills', {
            method: 'POST',
            body: JSON.stringify(payload),
            signal: controller.signal
          })
        }
      } catch (netErr) {
        clearTimeout(timeout)
        await saveOpenBillOffline(netErr.name === 'AbortError' ? 'Timeout server' : netErr.message)
        return
      }
      clearTimeout(timeout)

      if (res.ok) {
        setCartItems([])
        setOrderType('Makan di tempat')
        setOrderNotes('')
        setSelectedCustomer(null)
        setEditingBillId(null)
        await fetchOpenBills()
        setCurrentView('open-bills')
      } else if (res.status >= 500) {
        await saveOpenBillOffline(`Server error (${res.status})`)
      } else {
        const err = await res.json().catch(() => ({}))
        const isAuthErr = res.status === 401 || res.status === 403 || String(err.error || '').toLowerCase().includes('token')
        if (!isAuthErr) {
          setUiModal({
            type: 'error',
            title: 'Gagal Menyimpan Open Bill',
            message: err.error || 'Terjadi kesalahan saat menyimpan open bill.',
            onConfirm: () => setUiModal(null)
          })
        }
      }
    } catch (e) {
      console.error('Failed to save open bill, falling back to IndexedDB:', e)
      await saveOpenBillOffline(e.message || 'Kesalahan jaringan')
    }
  }

  const handlePayOpenBill = (bill) => {
    setActiveOpenBill(bill)
    setCartItems(bill.items.map(i => ({
      ...i,
      name: i.menuName || i.name,
      price: i.price,
      quantity: i.quantity,
      notes: i.notes || ''
    })))
    setOrderType(bill.orderType || 'Makan di tempat')
    setOrderNotes(bill.notes || '')
    setSelectedCustomer({ name: bill.customerName, id_customer: 'open_bill' })
    setCurrentView('payment')
  }

  const handleEditOpenBill = (bill) => {
    setEditingBillId(bill.id_transaction)
    setCartItems(bill.items.map((i, idx) => ({
      ...i,
      cartItemId: `bill-item-${i.id_transaction_item || idx}`,
      name: i.menuName || i.name,
      price: i.price,
      quantity: i.quantity,
      notes: i.notes || ''
    })))
    setOrderType(bill.orderType || 'Makan di tempat')
    setOrderNotes(bill.notes || '')
    setSelectedCustomer({ name: bill.customerName, id_customer: 'open_bill' })
    setCurrentView('checkout')
  }

  const handleCancelOpenBill = async (id) => {
    const cancelOffline = async () => {
      await enqueueOfflineOpenBillCancel(id)
      setOpenBills(getCachedOpenBills())
    }

    if (!navigator.onLine || isLocalBillId(id)) {
      await cancelOffline()
      return
    }

    try {
      const res = await fetchWithAuth(`/api/open-bills/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setOpenBills(prev => prev.filter(b => b.id_transaction !== id))
        fetchOpenBills()
      } else if (res.status >= 500) {
        await cancelOffline()
      } else {
        const err = await res.json().catch(() => ({}))
        const isAuthErr = res.status === 401 || res.status === 403 || String(err.error || '').toLowerCase().includes('token')
        if (!isAuthErr) {
          setUiModal({
            type: 'error',
            title: 'Gagal Membatalkan Open Bill',
            message: err.error || 'Terjadi kesalahan saat membatalkan open bill.',
            onConfirm: () => setUiModal(null)
          })
        }
      }
    } catch (e) {
      console.warn('Failed to cancel open bill online, queuing offline cancel:', e)
      await cancelOffline()
    }
  }

  // ─── Cart Totals
  const cartTotal = cartItems.reduce((acc, i) => {
    const price = i.isManual ? i.price : getActivePrice(i, orderType)
    return acc + (price * i.quantity)
  }, 0)
  const cartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0)

  // ─── Payment Success Handler
  const handlePaymentSuccess = async (data) => {
    const payload = {
      orderType: orderType || 'Makan di tempat',
      paymentType: data.method,
      totalAmount: cartTotal,
      notes: orderNotes,
      customerName: selectedCustomer ? selectedCustomer.name : 'Umum / Guest',
      items: cartItems.map(item => ({
        name: item.name,
        price: item.isManual ? item.price : getActivePrice(item, orderType),
        quantity: item.quantity,
        notes: item.notes || null,
        id_menu: item.id_menu || undefined
      })),
      cashierName: currentUser?.username || 'Kasir'
    }

    const processAsOffline = async (reason = '') => {
      console.warn('[PAY] Saving transaction to IndexedDB offline queue:', reason)
      const offlineTx = await enqueueOfflineTransaction({
        payload,
        data,
        isOpenBillPayment: Boolean(activeOpenBill),
        billId: activeOpenBill?.id_transaction,
        billSnapshot: activeOpenBill,
        items: cartItems
      })
      if (activeOpenBill) {
        setOpenBills(getCachedOpenBills())
      }
      setLastTransaction({ 
        ...data, 
        id_transaction: offlineTx.tempId, 
        queueNo: offlineTx.queueNo, 
        notes: payload.notes, 
        customerName: activeOpenBill?.customerName || payload.customerName,
        cashierName: payload.cashierName,
        items: cartItems,
        orderNo: offlineTx.orderNo,
        isOffline: true
      })
      setCartItems([])
      setOrderType('Makan di tempat')
      setOrderNotes('')
      setSelectedCustomer(null)
      setActiveOpenBill(null)
      setEditingBillId(null)
      setCurrentView('success')
    }

    // If device is offline OR paying an offline-created Open Bill that hasn't synced yet
    if (!navigator.onLine || (activeOpenBill && isLocalBillId(activeOpenBill.id_transaction))) {
      await processAsOffline(!navigator.onLine ? 'Perangkat kasir sedang offline' : 'Open Bill masih berstatus lokal')
      if (navigator.onLine) {
        syncOfflineQueue(fetchWithAuth).then(() => fetchOpenBills()).catch(() => {})
      }
      return
    }

    try {
      console.log('[PAY] Sending payload to server:', JSON.stringify(payload))
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 10000)
      
      let res
      try {
        if (activeOpenBill) {
          res = await fetchWithAuth(`/api/open-bills/${activeOpenBill.id_transaction}/pay`, {
            method: 'POST',
            body: JSON.stringify({ paymentType: data.method }),
            signal: controller.signal
          })
        } else {
          res = await fetchWithAuth('/api/transactions', {
            method: 'POST',
            body: JSON.stringify(payload),
            signal: controller.signal
          })
        }
      } catch (netErr) {
        clearTimeout(timeout)
        await processAsOffline(netErr.name === 'AbortError' ? 'Koneksi timeout' : netErr.message)
        return
      }
      clearTimeout(timeout)
      
      console.log(`[PAY] Server status: ${res.status}`)

      if (res.ok) {
        const saved = await res.json()
        console.log('[PAY] Transaction saved:', saved.id_transaction, 'Queue:', saved.queueNo)
        setLastTransaction({ 
          ...data, 
          id_transaction: saved.id_transaction, 
          queueNo: saved.queueNo, 
          notes: saved.notes, 
          customerName: saved.customerName || activeOpenBill?.customerName || payload.customerName,
          cashierName: saved.cashierName || payload.cashierName,
          items: cartItems,
          orderNo: saved.orderNo
        })
        setCartItems([])
        setOrderType('Makan di tempat')
        setOrderNotes('')
        setSelectedCustomer(null)
        setActiveOpenBill(null)
        setEditingBillId(null)
        fetchOpenBills()
        setCurrentView('success')
      } else {
        if (res.status >= 500) {
          await processAsOffline(`Server internal error (${res.status})`)
          return
        }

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
      await processAsOffline(err.message || 'Kesalahan Jaringan')
    }
  }

  const handleBackToMainFromSuccess = async () => {
    try {
      const res = await fetchWithAuth('/api/menus');
      if (res.ok) {
        const latestMenus = await res.json();
        setMenus(latestMenus);

        if (lastTransaction && lastTransaction.items) {
          const lowStockAlerts = [];
          for (const txItem of lastTransaction.items) {
            const updatedMenu = latestMenus.find(m => m.name === txItem.name);
            if (updatedMenu && updatedMenu.trackStock) {
              const limit = updatedMenu.minStock > 0 ? updatedMenu.minStock : 5;
              if (updatedMenu.stock <= 0) {
                lowStockAlerts.push({ name: updatedMenu.name, stock: updatedMenu.stock });
              } else if (updatedMenu.stock <= limit) {
                lowStockAlerts.push({ name: updatedMenu.name, stock: updatedMenu.stock });
              }
            }
          }

          if (lowStockAlerts.length > 0) {
            setStockAlertModal({
              title: 'Peringatan Stok Pasca Transaksi',
              message: 'Beberapa menu yang baru saja Anda pesan memiliki stok kritis atau telah habis/minus.',
              items: lowStockAlerts
            });
          }
        }
      }
    } catch (e) {
      console.error('Failed to check post-transaction stock', e);
    }
    setCurrentView('main');
  }

  // ─── Views
  const isFullScreenView = ['payment', 'success', 'failed'].includes(currentView)

  const getViewTitle = () => {
    switch (currentView) {
      case 'main': return 'Soto Bening'
      case 'open-bills': return 'Open Bill (Bayar Nanti)'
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
      case 'open-bills':
        return (
          <OpenBills
            openBills={openBills}
            onBack={() => setCurrentView('main')}
            onPayBill={handlePayOpenBill}
            onEditBill={handleEditOpenBill}
            onCancelBill={handleCancelOpenBill}
            onSaveCurrentCartAsOpenBill={() => setCurrentView('checkout')}
            cartItems={cartItems}
            cartTotal={cartTotal}
            onRefresh={fetchOpenBills}
            isOnline={isOnline}
            conflictCount={conflictCount}
            onSyncOffline={async () => {
              const res = await syncOfflineQueue(fetchWithAuth)
              await fetchOpenBills()
              return res
            }}
          />
        )
      case 'add-product':
        return (
          <AddProduct
            initialData={editingProduct}
            onBack={() => {
              setEditingProduct(null);
              localStorage.removeItem('menusCache');
              fetchData();
              setCurrentView('main');
            }}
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
            onBack={() => {
              setEditingBillId(null)
              setCurrentView('main')
            }}
            onPay={() => setCurrentView('payment')}
            onSaveOpenBill={handleSaveOpenBill}
            editingBill={editingBillId ? openBills.find(b => b.id_transaction === editingBillId) : null}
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
            onNewOrder={handleBackToMainFromSuccess}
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
                  onRefresh={async () => {
                    await Promise.all([
                      fetchData(),
                      fetchOpenBills(),
                      fetchWithAuth('/api/online-orders/pending')
                        .then(r => r.ok ? r.json() : [])
                        .then(d => setPendingOnlineOrders(Array.isArray(d) ? d.length : 0))
                        .catch(() => {})
                    ])
                  }}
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
          openBillCount={openBills.length}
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
            openBillCount={openBills.length}
            onOpenBillClick={() => setCurrentView('open-bills')}
            offlineCount={offlineCount}
            conflictCount={conflictCount}
            isOnline={isOnline}
            onSyncOffline={async () => {
              const res = await syncOfflineQueue(fetchWithAuth)
              if (res.newConflicts > 0) {
                setUiModal({
                  type: 'warning',
                  title: 'Konflik Sinkronisasi Terdeteksi',
                  message: `${res.newConflicts} operasi memerlukan resolusi konflik. Silakan pilih versi yang diinginkan pada tab Konflik.`,
                  onConfirm: () => setUiModal(null)
                })
                await fetchOpenBills()
              } else if (res.syncedCount > 0) {
                setUiModal({
                  type: 'success',
                  title: 'Sinkronisasi Berhasil',
                  message: `${res.syncedCount} operasi offline berhasil dikirim ke database server.`,
                  onConfirm: () => setUiModal(null)
                })
                await fetchOpenBills()
              }
              return res
            }}
            onResolveConflict={async (conflictId, strategy) => {
              const res = await resolveOfflineConflict(conflictId, strategy, fetchWithAuth)
              if (res.ok) {
                await fetchOpenBills()
                await syncOfflineQueue(fetchWithAuth)
                await fetchOpenBills()
              } else {
                setUiModal({
                  type: 'error',
                  title: 'Gagal Menyelesaikan Konflik',
                  message: res.error || 'Terjadi kesalahan saat memproses resolusi konflik.',
                  onConfirm: () => setUiModal(null)
                })
              }
              return res
            }}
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
              const isNewOrder = toast.type === 'NEW_ONLINE_ORDER'
              const isRestock = toast.type === 'RESTOCK'
              const isHabis = !isNewOrder && !isRestock && toast.stock <= 0
              const isKritis = !isNewOrder && !isRestock && toast.stock > 0 && toast.stock <= 2

              const bgClass = isNewOrder
                ? 'from-[#001D3D] to-[#003566]'
                : isRestock
                  ? 'from-emerald-500 to-teal-600'
                  : isHabis
                    ? 'from-red-600 to-red-700'
                    : isKritis
                      ? 'from-orange-500 to-orange-600'
                      : 'from-amber-500 to-yellow-500'

              const label = isNewOrder
                ? 'PESANAN ONLINE BARU'
                : isRestock
                  ? 'RESTOCK PRODUK'
                  : isHabis
                    ? (toast.stock < 0 ? 'STOK MINUS' : 'STOK HABIS')
                    : isKritis
                      ? 'STOK KRITIS'
                      : 'STOK RENDAH'

              return (
                <div
                  key={toast.id}
                  onClick={() => {
                    if (isNewOrder) {
                      setCurrentView('online-orders')
                      setStockToasts(prev => prev.filter(t => t.id !== toast.id))
                    }
                  }}
                  className={`bg-gradient-to-br ${bgClass} text-white rounded-xl p-3.5 shadow-2xl relative overflow-hidden ${isNewOrder ? 'cursor-pointer hover:brightness-110 transition-all' : ''}`}
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setStockToasts(prev => prev.filter(t => t.id !== toast.id))
                    }}
                    className="absolute top-2 right-2 p-0.5 opacity-70 hover:opacity-100"
                    aria-label="Tutup"
                  >
                    <X size={13} />
                  </button>
                  <div className="flex items-start gap-2.5 pr-4">
                    <div className="bg-white/20 p-1.5 rounded-lg shrink-0 mt-0.5">
                      {isNewOrder ? <ShoppingCart size={16} /> : <BellRing size={16} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] font-black uppercase tracking-widest opacity-80 mb-0.5">{label}</p>
                      <p className="font-black text-[13px] leading-tight truncate">{toast.name}</p>
                      <p className="text-[11px] mt-0.5 opacity-90 truncate">
                        {isNewOrder
                          ? (toast.statusLabel || 'Ketuk untuk melihat pesanan')
                          : isRestock
                            ? `Ditambah: +${toast.addedAmount} (Total: ${toast.stock})`
                            : <>Sisa: <span className="font-black text-base leading-none">{toast.stock}</span></>}
                      </p>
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
        {stockAlertModal && (
          <div className="fixed inset-0 bg-black/60 z-[999] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl border border-gray-100 p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mb-4">
                <AlertTriangle size={32} />
              </div>
              <h3 className="font-black text-lg text-gray-900 tracking-tight mb-2">{stockAlertModal.title}</h3>
              <p className="text-xs text-gray-500 mb-4">{stockAlertModal.message}</p>
              
              {stockAlertModal.items && stockAlertModal.items.length > 0 && (
                <div className="w-full bg-gray-50 rounded-2xl p-4 mb-5 max-h-40 overflow-y-auto no-scrollbar space-y-2 text-left">
                  {stockAlertModal.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs border-b border-gray-100 last:border-b-0 pb-1.5 last:pb-0">
                      <span className="font-bold text-gray-700 truncate pr-2">{item.name}</span>
                      <span className={`font-black shrink-0 px-2 py-0.5 rounded text-[10px] ${
                        item.stock <= 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {item.stock <= 0 ? `HABIS (${item.stock})` : `${item.stock} Pcs`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              
              <button 
                onClick={() => setStockAlertModal(null)}
                className="w-full bg-[#001D3D] text-white py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black transition-all active:scale-[0.98] shadow-lg shadow-blue-900/10"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}

        {/* Universal UI Dialog Modal */}
        {uiModal && (
          <UIModal
            isOpen={!!uiModal}
            type={uiModal.type}
            title={uiModal.title}
            message={uiModal.message}
            confirmText={uiModal.confirmText}
            cancelText={uiModal.cancelText}
            onConfirm={() => {
              if (typeof uiModal.onConfirm === 'function') {
                uiModal.onConfirm()
              }
              setUiModal(null)
            }}
            onCancel={() => {
              if (typeof uiModal.onCancel === 'function') {
                uiModal.onCancel()
              }
              setUiModal(null)
            }}
            onClose={() => setUiModal(null)}
            preventDismiss={uiModal.preventDismiss}
          />
        )}



        {/* PWA Exit Confirmation Modal */}
        {showExitModal && (
          <UIModal
            isOpen={showExitModal}
            type="confirm"
            title="Keluar dari Aplikasi?"
            message="Apakah Anda yakin ingin keluar dari aplikasi Kasir Soto Bening Ambarawa?"
            confirmText="Ya, Keluar"
            cancelText="Tidak"
            onConfirm={() => {
              allowExitRef.current = true
              setShowExitModal(false)
              window.history.go(-2)
            }}
            onCancel={() => setShowExitModal(false)}
            onClose={() => setShowExitModal(false)}
          />
        )}

        <InstallPWA />
      </div>
    </div>
  )
}

export default App
