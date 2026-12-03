/**
 * IndexedDB Offline-First Persistence Layer for Soto Bening Ambarawa POS
 * Stores:
 *  - sync_queue:     FIFO queue of offline operations (transactions & open bills)
 *  - open_bills:     Local snapshot & offline-created/edited open bills
 *  - id_mappings:    Maps offline localBillId (OFF-BILL-...) -> server numeric id_transaction
 *  - sync_conflicts: Detected server/client conflicts awaiting cashier resolution
 *  - meta:           Shared metadata (apiBaseUrl, authToken) accessible by Service Worker Background Sync
 */

export const DB_NAME = 'sba_pos_offline_db'
export const DB_VERSION = 1

export const STORES = {
  SYNC_QUEUE: 'sync_queue',
  OPEN_BILLS: 'open_bills',
  ID_MAPPINGS: 'id_mappings',
  CONFLICTS: 'sync_conflicts',
  META: 'meta',
}

let dbPromise = null

export function isIndexedDBSupported() {
  return typeof indexedDB !== 'undefined'
}

export function openOfflineDB() {
  if (!isIndexedDBSupported()) {
    return Promise.reject(new Error('IndexedDB is not supported in this environment'))
  }
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)

    req.onupgradeneeded = (event) => {
      const db = event.target.result

      if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
        const qStore = db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'opId' })
        qStore.createIndex('createdAt', 'createdAt', { unique: false })
        qStore.createIndex('entityId', 'entityId', { unique: false })
        qStore.createIndex('syncStatus', 'syncStatus', { unique: false })
      }

      if (!db.objectStoreNames.contains(STORES.OPEN_BILLS)) {
        const bStore = db.createObjectStore(STORES.OPEN_BILLS, { keyPath: 'id_transaction' })
        bStore.createIndex('createdAt', 'createdAt', { unique: false })
      }

      if (!db.objectStoreNames.contains(STORES.ID_MAPPINGS)) {
        db.createObjectStore(STORES.ID_MAPPINGS, { keyPath: 'localId' })
      }

      if (!db.objectStoreNames.contains(STORES.CONFLICTS)) {
        const cStore = db.createObjectStore(STORES.CONFLICTS, { keyPath: 'conflictId' })
        cStore.createIndex('createdAt', 'createdAt', { unique: false })
      }

      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' })
      }
    }

    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }

    req.onerror = () => {
      dbPromise = null
      reject(req.error || new Error('Failed to open IndexedDB'))
    }
  })

  return dbPromise
}

async function runTx(storeName, mode, operation) {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode)
    const store = tx.objectStore(storeName)
    let result
    try {
      const req = operation(store)
      if (req && typeof req.onsuccess !== 'undefined') {
        req.onsuccess = () => {
          result = req.result
        }
        req.onerror = () => reject(req.error)
      } else {
        result = req
      }
    } catch (err) {
      reject(err)
      return
    }
    tx.oncomplete = () => resolve(result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'))
  })
}

export async function idbGetAll(storeName) {
  if (!isIndexedDBSupported()) return []
  try {
    const rows = await runTx(storeName, 'readonly', (s) => s.getAll())
    return Array.isArray(rows) ? rows : []
  } catch (e) {
    console.error(`[IDB] getAll(${storeName}) failed:`, e)
    return []
  }
}

export async function idbGet(storeName, key) {
  if (!isIndexedDBSupported()) return null
  try {
    return (await runTx(storeName, 'readonly', (s) => s.get(key))) || null
  } catch (e) {
    console.error(`[IDB] get(${storeName}, ${key}) failed:`, e)
    return null
  }
}

export async function idbPut(storeName, value) {
  if (!isIndexedDBSupported()) return value
  await runTx(storeName, 'readwrite', (s) => s.put(value))
  return value
}

export async function idbDelete(storeName, key) {
  if (!isIndexedDBSupported()) return
  await runTx(storeName, 'readwrite', (s) => s.delete(key))
}

export async function idbClear(storeName) {
  if (!isIndexedDBSupported()) return
  await runTx(storeName, 'readwrite', (s) => s.clear())
}

export async function idbReplaceAll(storeName, items) {
  if (!isIndexedDBSupported()) return
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    store.clear()
    for (const item of items) {
      store.put(item)
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

/**
 * Compute deterministic signature of an Open Bill's items + totalAmount + customerName
 * Used for optimistic concurrency & conflict detection during offline sync.
 */
export function computeBillSignature(bill) {
  if (!bill) return ''
  const items = Array.isArray(bill.items) ? bill.items : []
  const normalized = items
    .map((i) => ({
      name: String(i.menuName || i.name || '').trim().toLowerCase(),
      qty: Math.round(Number(i.quantity || 0)),
      price: Math.round(Number(i.price || 0)),
      notes: String(i.notes || '').trim(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.price - b.price)

  const total = Math.round(Number(bill.totalAmount || 0))
  const customer = String(bill.customerName || '').trim().toLowerCase()
  return JSON.stringify({ customer, total, items: normalized })
}

export async function saveSyncMeta(apiBaseUrl, authToken) {
  if (!isIndexedDBSupported()) return
  try {
    if (apiBaseUrl) {
      await idbPut(STORES.META, { key: 'apiBaseUrl', value: apiBaseUrl })
    }
    if (authToken !== undefined) {
      await idbPut(STORES.META, { key: 'authToken', value: authToken || '' })
    }
  } catch (e) {
    console.warn('[IDB] Failed saving sync meta:', e)
  }
}

export async function saveLocalIdMapping(localId, serverId) {
  if (!localId || !serverId) return
  await idbPut(STORES.ID_MAPPINGS, {
    localId: String(localId),
    serverId: Number(serverId),
    mappedAt: new Date().toISOString(),
  })
}

export async function resolveServerId(id) {
  if (id === null || id === undefined) return null
  if (typeof id === 'number' && !Number.isNaN(id)) return id
  const str = String(id)
  if (/^\d+$/.test(str)) return Number(str)
  const mapping = await idbGet(STORES.ID_MAPPINGS, str)
  return mapping ? Number(mapping.serverId) : null
}

