/**
 * Custom Service Worker for Soto Bening Ambarawa POS (PWA Offline-First)
 * Combines Workbox precaching & runtime caching with native Background Sync API
 * backed by IndexedDB (sba_pos_offline_db).
 */
import { clientsClaim } from 'workbox-core'
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'
import { NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'

self.skipWaiting()
clientsClaim()

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

// ─── Runtime Caching (Identical & extended with /api/open-bills) ─────────────
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/menus') || url.pathname.startsWith('/api/categories'),
  new NetworkFirst({
    cacheName: 'api-menu-cache',
    networkTimeoutSeconds: 3,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 7 }),
    ],
  })
)

registerRoute(
  ({ url }) => url.pathname.startsWith('/api/customers') || url.pathname.startsWith('/api/open-bills'),
  new NetworkFirst({
    cacheName: 'api-operational-cache',
    networkTimeoutSeconds: 3,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 3 }),
    ],
  })
)

registerRoute(
  ({ request, url }) =>
    request.destination === 'image' || /\.(png|jpg|jpeg|svg|webp|gif)$/i.test(url.pathname),
  new StaleWhileRevalidate({
    cacheName: 'product-images-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  })
)

registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
  new StaleWhileRevalidate({
    cacheName: 'google-fonts-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
)

// ─── Background Sync Handler (IndexedDB-backed FIFO Sync) ────────────────────
const SYNC_TAG = 'sba-pos-offline-sync'
const DB_NAME = 'sba_pos_offline_db'
const DB_VERSION = 1

function openSWDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function swIdbGetAll(db, storeName) {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(storeName)) return resolve([])
    const tx = db.transaction(storeName, 'readonly')
    const req = tx.objectStore(storeName).getAll()
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => reject(req.error)
  })
}

function swIdbGet(db, storeName, key) {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(storeName)) return resolve(null)
    const tx = db.transaction(storeName, 'readonly')
    const req = tx.objectStore(storeName).get(key)
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => reject(req.error)
  })
}

function swIdbPut(db, storeName, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).put(value)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

function swIdbDelete(db, storeName, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function runHeadlessBackgroundSync() {
  let db
  try {
    db = await openSWDb()
  } catch {
    return
  }

  const queue = (await swIdbGetAll(db, 'sync_queue')).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  )
  if (queue.length === 0) return

  const apiMeta = await swIdbGet(db, 'meta', 'apiBaseUrl')
  const tokenMeta = await swIdbGet(db, 'meta', 'authToken')
  const apiBase = apiMeta?.value
  const token = tokenMeta?.value
  if (!apiBase || !token) return

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  for (const op of queue) {
    if (op.syncStatus === 'conflict') continue

    // Resolve localBillId -> serverBillId if mapped
    let targetId = op.billId
    if (targetId && !/^\d+$/.test(String(targetId))) {
      const mapping = await swIdbGet(db, 'id_mappings', String(targetId))
      if (mapping?.serverId) {
        targetId = mapping.serverId
      } else {
        // Parent CREATE_OPEN_BILL hasn't synced yet
        continue
      }
    }

    let url = ''
    let method = 'POST'
    let body = null

    if (op.opType === 'CREATE_TRANSACTION') {
      url = `${apiBase}/api/transactions`
      method = 'POST'
      body = JSON.stringify({ ...op.payload, clientOfflineId: op.opId })
    } else if (op.opType === 'CREATE_OPEN_BILL') {
      url = `${apiBase}/api/open-bills`
      method = 'POST'
      body = JSON.stringify({ ...op.payload, clientOfflineId: op.opId })
    } else if (op.opType === 'UPDATE_OPEN_BILL') {
      url = `${apiBase}/api/open-bills/${targetId}`
      method = 'PUT'
      body = JSON.stringify({
        ...op.payload,
        expectedSignature: op.expectedSignature || undefined,
        conflictStrategy: op.conflictStrategy || 'check',
      })
    } else if (op.opType === 'PAY_OPEN_BILL') {
      url = `${apiBase}/api/open-bills/${targetId}/pay`
      method = 'POST'
      body = JSON.stringify({
        paymentType: op.method || op.payload?.paymentType || 'CASH',
        expectedTotalAmount: op.expectedTotalAmount,
        expectedSignature: op.expectedSignature || undefined,
        conflictStrategy: op.conflictStrategy || 'check',
      })
    } else if (op.opType === 'CANCEL_OPEN_BILL') {
      url = `${apiBase}/api/open-bills/${targetId}`
      method = 'DELETE'
    } else {
      continue
    }

    const res = await fetch(url, { method, headers, body })

    if (res.ok) {
      const saved = await res.json().catch(() => ({}))
      if (op.opType === 'CREATE_OPEN_BILL' && op.localBillId && saved.id_transaction) {
        await swIdbPut(db, 'id_mappings', {
          localId: String(op.localBillId),
          serverId: Number(saved.id_transaction),
          mappedAt: new Date().toISOString(),
        })
        await swIdbDelete(db, 'open_bills', op.localBillId)
      }
      if (op.opType === 'PAY_OPEN_BILL' || op.opType === 'CANCEL_OPEN_BILL') {
        await swIdbDelete(db, 'open_bills', op.billId)
      }
      await swIdbDelete(db, 'sync_queue', op.opId)
    } else if (res.status === 409) {
      // Conflict detected during background sync: store in sync_conflicts for cashier resolution
      const errData = await res.json().catch(() => ({}))
      await swIdbPut(db, 'sync_conflicts', {
        conflictId: `CONF-${op.opId}`,
        opId: op.opId,
        opType: op.opType,
        code: errData.code || 'SYNC_CONFLICT',
        message: errData.error || 'Terjadi konflik data saat sinkronisasi dengan server.',
        localOperation: op,
        serverBill: errData.serverBill || null,
        createdAt: new Date().toISOString(),
      })
      await swIdbPut(db, 'sync_queue', { ...op, syncStatus: 'conflict', syncError: errData.error })
    } else if (res.status >= 500) {
      // Throw so browser Background Sync retries automatically with exponential backoff
      throw new Error(`Server error ${res.status}`)
    }
  }
}

self.addEventListener('sync', (event) => {
  if (event.tag !== SYNC_TAG) return

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })

      if (windowClients.length > 0) {
        // Delegate to active app client so React state, modals, and UI update immediately
        for (const client of windowClients) {
          client.postMessage({ type: 'TRIGGER_OFFLINE_SYNC', tag: SYNC_TAG })
        }
      } else {
        // No open tab: execute sync directly inside Service Worker!
        await runHeadlessBackgroundSync()
      }
    })()
  )
})

