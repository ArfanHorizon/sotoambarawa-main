/**
 * Offline Transaction Queue Manager for Soto Bening POS
 * Allows cashier to complete orders even when internet/server is unreachable.
 * Automatically synchronizes with server when connection is restored.
 */

const STORAGE_KEY = 'sba_offline_transactions'
let isSyncing = false

export function getOfflineQueue() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch (e) {
    console.error('[OFFLINE-QUEUE] Failed to read queue:', e)
    return []
  }
}

export function getOfflineQueueCount() {
  return getOfflineQueue().length
}

function saveOfflineQueue(queue) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue))
    notifyQueueChange(queue)
  } catch (e) {
    console.error('[OFFLINE-QUEUE] Failed to save queue:', e)
  }
}

function notifyQueueChange(queue = null) {
  const current = queue || getOfflineQueue()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('offline-queue-changed', {
        detail: { count: current.length, queue: current }
      })
    )
  }
}

/**
 * Enqueue a new offline transaction
 */
export function enqueueOfflineTransaction({ payload, data, isOpenBillPayment = false, billId = null, items = [] }) {
  const now = new Date()
  const dateStr = now.toISOString().slice(2, 10).replace(/-/g, '')
  const suffix = String(Date.now()).slice(-4)
  const tempId = `OFF-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
  const queueNo = `OFF-${suffix}`
  const orderNo = `OFF-${dateStr}-${suffix}`

  const offlineTx = {
    tempId,
    id_transaction: tempId,
    queueNo,
    orderNo,
    createdAt: now.toISOString(),
    timestamp: now.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
    isOffline: true,
    syncStatus: 'pending',
    syncError: null,
    retryCount: 0,
    isOpenBillPayment,
    billId,
    payload,
    method: data?.method || payload?.paymentType || 'CASH',
    totalAmount: payload?.totalAmount || 0,
    notes: payload?.notes || '',
    customerName: payload?.customerName || 'Umum / Guest',
    orderType: payload?.orderType || 'Makan di tempat',
    items: (items && items.length > 0) ? items : (payload?.items || []),
  }

  const queue = getOfflineQueue()
  queue.push(offlineTx)
  saveOfflineQueue(queue)
  console.log('[OFFLINE-QUEUE] Enqueued offline transaction:', tempId, orderNo)

  return offlineTx
}

/**
 * Remove an item from the offline queue
 */
export function removeOfflineTransaction(tempId) {
  const queue = getOfflineQueue().filter(t => t.tempId !== tempId)
  saveOfflineQueue(queue)
}

/**
 * Clear the entire offline queue
 */
export function clearOfflineQueue() {
  saveOfflineQueue([])
}

/**
 * Synchronize all queued transactions with the server sequentially
 */
export async function syncOfflineQueue(fetchWithAuth) {
  if (isSyncing) {
    console.log('[OFFLINE-SYNC] Sync already in progress, skipping.')
    return { syncedCount: 0, remainingCount: getOfflineQueueCount(), inProgress: true }
  }

  const queue = getOfflineQueue()
  if (queue.length === 0) {
    return { syncedCount: 0, remainingCount: 0 }
  }

  isSyncing = true
  let syncedCount = 0
  const errors = []

  console.log(`[OFFLINE-SYNC] Starting sync of ${queue.length} offline transactions...`)

  try {
    for (const item of queue) {
      try {
        let res
        if (item.isOpenBillPayment && item.billId) {
          res = await fetchWithAuth(`/api/open-bills/${item.billId}/pay`, {
            method: 'POST',
            body: JSON.stringify({ paymentType: item.method })
          })
        } else {
          res = await fetchWithAuth('/api/transactions', {
            method: 'POST',
            body: JSON.stringify(item.payload)
          })
        }

        if (res.ok) {
          const saved = await res.json().catch(() => ({}))
          console.log(`[OFFLINE-SYNC] Successfully synced ${item.orderNo} -> Server TRX ID:`, saved.id_transaction || saved.id)
          removeOfflineTransaction(item.tempId)
          syncedCount++
        } else {
          // If server rejects (4xx status), e.g. validation error or invalid request
          const errData = await res.json().catch(() => ({}))
          const errorMsg = errData.error || `Server HTTP ${res.status}`
          console.warn(`[OFFLINE-SYNC] Server rejected ${item.orderNo}:`, errorMsg)

          if (res.status >= 400 && res.status < 500) {
            // Unrecoverable client error — mark failed or discard to prevent queue block
            removeOfflineTransaction(item.tempId)
            errors.push({ orderNo: item.orderNo, error: errorMsg })
          } else {
            // 5xx Server Error — keep in queue for next cycle
            break
          }
        }
      } catch (networkError) {
        // Network still down or server unreachable, halt sync loop
        console.warn(`[OFFLINE-SYNC] Network error while syncing ${item.orderNo}:`, networkError.message)
        break
      }
    }
  } finally {
    isSyncing = false
  }

  const remainingCount = getOfflineQueueCount()
  console.log(`[OFFLINE-SYNC] Sync complete. Synced: ${syncedCount}, Remaining: ${remainingCount}`)

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('offline-sync-completed', {
        detail: { syncedCount, remainingCount, errors }
      })
    )
  }

  return { syncedCount, remainingCount, errors }
}

/**
 * Initialize automatic listeners for online events and background retry
 */
export function initOfflineSync(fetchWithAuth, onSynced = null) {
  if (typeof window === 'undefined') return () => {}

  const handleOnline = async () => {
    console.log('[OFFLINE-SYNC] Internet connection restored. Attempting auto-sync...')
    const result = await syncOfflineQueue(fetchWithAuth)
    if (onSynced && result.syncedCount > 0) {
      onSynced(result)
    }
  }

  window.addEventListener('online', handleOnline)

  // Periodic check every 30 seconds when online and queue has items
  const interval = setInterval(async () => {
    if (navigator.onLine && getOfflineQueueCount() > 0 && !isSyncing) {
      const result = await syncOfflineQueue(fetchWithAuth)
      if (onSynced && result.syncedCount > 0) {
        onSynced(result)
      }
    }
  }, 30000)

  // Initial trigger if online on start
  if (navigator.onLine && getOfflineQueueCount() > 0) {
    syncOfflineQueue(fetchWithAuth).then(result => {
      if (onSynced && result.syncedCount > 0) onSynced(result)
    })
  }

  return () => {
    window.removeEventListener('online', handleOnline)
    clearInterval(interval)
  }
}
