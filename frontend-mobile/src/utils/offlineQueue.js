/**
 * Offline-First Queue, IndexedDB Sync & Conflict Resolution Engine
 * for Soto Bening Ambarawa POS.
 *
 * Capabilities:
 * 1. Persistent IndexedDB storage (with automatic legacy localStorage migration)
 * 2. Background Sync API registration (`sba-pos-offline-sync`) + SW message bridge + online/interval fallback
 * 3. Full offline lifecycle:
 *    - CREATE_TRANSACTION (regular sales)
 *    - CREATE_OPEN_BILL   (new Open Bill creation while offline)
 *    - UPDATE_OPEN_BILL   (editing/adding items to local or server Open Bills offline)
 *    - PAY_OPEN_BILL      (settling local or server Open Bills offline)
 *    - CANCEL_OPEN_BILL   (canceling local or server Open Bills offline, with smart compaction)
 * 4. Optimistic concurrency & Conflict Resolution Engine (HTTP 409 handling):
 *    - BILL_MODIFIED_CONFLICT -> merge_items | client_wins | server_wins
 *    - BILL_ALREADY_PAID      -> server_wins | create_new_transaction
 *    - BILL_DELETED_ON_SERVER -> recreate_bill | create_new_transaction | server_wins
 *    - BILL_AMOUNT_CHANGED    -> pay_server_amount | create_new_transaction | server_wins
 */

import {
  STORES,
  isIndexedDBSupported,
  openOfflineDB,
  idbGetAll,
  idbGet,
  idbPut,
  idbDelete,
  idbClear,
  computeBillSignature,
  saveSyncMeta,
  saveLocalIdMapping,
  resolveServerId,
} from './offlineDb.js'
import { API } from './api.js'

const LEGACY_STORAGE_KEY = 'sba_offline_transactions'
const LEGACY_BILLS_KEY = 'sba_open_bills'
export const BACKGROUND_SYNC_TAG = 'sba-pos-offline-sync'

let isSyncing = false
let initializedPromise = null

// Synchronous in-memory mirror kept in sync with IndexedDB for instant React rendering
let queueCache = []
let conflictsCache = []
let localBillsCache = []

export function isLocalBillId(id) {
  return typeof id === 'string' && id.startsWith('OFF-BILL-')
}

function dispatchStateEvents() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent('offline-queue-changed', {
      detail: {
        count: queueCache.length,
        conflictCount: conflictsCache.length,
        queue: [...queueCache],
        conflicts: [...conflictsCache],
      },
    })
  )
}

/**
 * Register a native Background Sync tag on the active PWA Service Worker.
 * Silently falls back to foreground online/interval sync on browsers without SyncManager (e.g. Safari).
 */
export async function registerBackgroundSync() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false
  try {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : ''
    await saveSyncMeta(API, token)
    const reg = await navigator.serviceWorker.ready
    if (reg && 'sync' in reg) {
      await reg.sync.register(BACKGROUND_SYNC_TAG)
      console.log('[BG-SYNC] Registered Background Sync tag:', BACKGROUND_SYNC_TAG)
      return true
    }
  } catch (err) {
    console.warn('[BG-SYNC] Background Sync registration unavailable, using fallback:', err?.message)
  }
  return false
}

/**
 * Initialize IndexedDB, migrate legacy localStorage items if any, and warm memory caches.
 */
export async function hydrateOfflineStore() {
  if (initializedPromise) return initializedPromise

  initializedPromise = (async () => {
    if (!isIndexedDBSupported()) {
      queueCache = readLegacyQueue()
      return
    }

    try {
      await openOfflineDB()
      const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : ''
      await saveSyncMeta(API, token)

      // Migrate legacy localStorage transactions into IndexedDB once
      const legacy = readLegacyQueue()
      if (legacy.length > 0) {
        for (const item of legacy) {
          const opId = item.tempId || `OFF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
          const migrated = {
            ...item,
            opId,
            tempId: opId,
            opType: item.isOpenBillPayment ? 'PAY_OPEN_BILL' : 'CREATE_TRANSACTION',
            entityId: item.billId ? String(item.billId) : opId,
            syncStatus: item.syncStatus || 'pending',
          }
          await idbPut(STORES.SYNC_QUEUE, migrated)
        }
        try {
          localStorage.removeItem(LEGACY_STORAGE_KEY)
        } catch (_) {}
      }

      // Migrate legacy cached open bills if IDB open_bills store is empty
      const existingBills = await idbGetAll(STORES.OPEN_BILLS)
      if (existingBills.length === 0) {
        try {
          const rawBills = localStorage.getItem(LEGACY_BILLS_KEY)
          if (rawBills) {
            const parsed = JSON.parse(rawBills)
            if (Array.isArray(parsed)) {
              for (const b of parsed) {
                await idbPut(STORES.OPEN_BILLS, {
                  ...b,
                  serverSignature: b.serverSignature || computeBillSignature(b),
                })
              }
            }
          }
        } catch (_) {}
      }

      await refreshCachesFromDB()
    } catch (e) {
      console.error('[OFFLINE-DB] Hydration failed, falling back to legacy storage:', e)
      queueCache = readLegacyQueue()
    }
  })()

  return initializedPromise
}

function readLegacyQueue() {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

async function refreshCachesFromDB() {
  if (!isIndexedDBSupported()) return
  const [q, c, b] = await Promise.all([
    idbGetAll(STORES.SYNC_QUEUE),
    idbGetAll(STORES.CONFLICTS),
    idbGetAll(STORES.OPEN_BILLS),
  ])
  queueCache = q.sort((a, b2) => new Date(a.createdAt).getTime() - new Date(b2.createdAt).getTime())
  conflictsCache = c.sort((a, b2) => new Date(b2.createdAt).getTime() - new Date(a.createdAt).getTime())
  localBillsCache = b.sort((a, b2) => new Date(b2.createdAt).getTime() - new Date(a.createdAt).getTime())
  dispatchStateEvents()
}

export function getOfflineQueue() {
  return [...queueCache]
}

export function getOfflineQueueCount() {
  return queueCache.length
}

export function getOfflineConflicts() {
  return [...conflictsCache]
}

export function getOfflineConflictCount() {
  return conflictsCache.length
}

export function getCachedOpenBills() {
  return [...localBillsCache]
}

// ─── Enqueue Operations ───────────────────────────────────────────────────────

/**
 * Enqueue a regular sale OR an Open Bill payment while offline
 */
export async function enqueueOfflineTransaction({
  payload,
  data,
  isOpenBillPayment = false,
  billId = null,
  billSnapshot = null,
  items = [],
}) {
  await hydrateOfflineStore()

  const now = new Date()
  const dateStr = now.toISOString().slice(2, 10).replace(/-/g, '')
  const suffix = String(Date.now()).slice(-4)
  const opId = `OFF-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
  const queueNo = `OFF-${suffix}`
  const orderNo = `OFF-${dateStr}-${suffix}`

  const existingBill = billSnapshot || (billId ? localBillsCache.find((b) => String(b.id_transaction) === String(billId)) : null)

  const op = {
    opId,
    tempId: opId,
    id_transaction: opId,
    opType: isOpenBillPayment && billId ? 'PAY_OPEN_BILL' : 'CREATE_TRANSACTION',
    entityId: billId ? String(billId) : opId,
    queueNo,
    orderNo,
    createdAt: now.toISOString(),
    timestamp: now.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
    isOffline: true,
    syncStatus: 'pending',
    syncError: null,
    retryCount: 0,
    isOpenBillPayment: Boolean(isOpenBillPayment && billId),
    billId,
    expectedTotalAmount: existingBill?.serverTotalAmount ?? existingBill?.totalAmount ?? payload?.totalAmount,
    expectedSignature: existingBill?.serverSignature || (existingBill && !existingBill.isOfflineCreated ? computeBillSignature(existingBill) : null),
    conflictStrategy: 'check',
    payload,
    method: data?.method || payload?.paymentType || 'CASH',
    totalAmount: payload?.totalAmount || 0,
    notes: payload?.notes || '',
    customerName: payload?.customerName || existingBill?.customerName || 'Umum / Guest',
    orderType: payload?.orderType || 'Makan di tempat',
    items: items && items.length > 0 ? items : payload?.items || [],
  }

  await idbPut(STORES.SYNC_QUEUE, op)

  // Remove settled open bill from active local open_bills store immediately so cashier UI updates
  if (isOpenBillPayment && billId) {
    await idbDelete(STORES.OPEN_BILLS, billId)
  }

  await refreshCachesFromDB()
  await registerBackgroundSync()
  console.log('[OFFLINE-QUEUE] Enqueued to IndexedDB:', op.opType, op.orderNo)
  return op
}

/**
 * Create a brand-new Open Bill while offline (stored in IndexedDB + Background Sync queue)
 */
export async function enqueueOfflineOpenBillCreate(payload) {
  await hydrateOfflineStore()

  const now = new Date()
  const dateStr = now.toISOString().slice(2, 10).replace(/-/g, '')
  const suffix = String(Date.now()).slice(-4)
  const localBillId = `OFF-BILL-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`
  const opId = `OP-CREATE-${localBillId}`
  const orderNo = `BILL-OFF-${dateStr}-${suffix}`

  const normalizedItems = (payload.items || []).map((item, idx) => ({
    id_transaction_item: `local-item-${Date.now()}-${idx}`,
    menuName: item.name || item.menuName,
    name: item.name || item.menuName,
    quantity: Math.round(Number(item.quantity || 1)),
    price: Number(item.price || 0),
    notes: item.notes || null,
    id_menu: item.id_menu || undefined,
  }))

  const localBill = {
    id_transaction: localBillId,
    orderNo,
    queueNo: `OFF-${suffix}`,
    orderType: 'Makan di tempat',
    paymentType: 'OPEN_BILL',
    totalAmount: Number(payload.totalAmount || 0),
    cashierName: payload.cashierName || 'Kasir',
    customerName: payload.customerName || 'Pelanggan Umum',
    status: 'open',
    notes: payload.notes || '',
    createdAt: now.toISOString(),
    items: normalizedItems,
    isOfflineCreated: true,
    isOfflineModified: false,
    syncStatus: 'pending',
    serverSignature: null,
  }

  const op = {
    opId,
    tempId: opId,
    opType: 'CREATE_OPEN_BILL',
    entityId: localBillId,
    localBillId,
    billId: localBillId,
    orderNo,
    createdAt: now.toISOString(),
    timestamp: now.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
    isOffline: true,
    syncStatus: 'pending',
    syncError: null,
    method: 'OPEN_BILL',
    totalAmount: localBill.totalAmount,
    customerName: localBill.customerName,
    orderType: localBill.orderType,
    items: normalizedItems,
    payload: {
      ...payload,
      orderType: 'Makan di tempat',
      items: normalizedItems,
    },
  }

  await idbPut(STORES.OPEN_BILLS, localBill)
  await idbPut(STORES.SYNC_QUEUE, op)
  await refreshCachesFromDB()
  await registerBackgroundSync()
  console.log('[OFFLINE-OPEN-BILL] Created offline Open Bill in IndexedDB:', localBillId)
  return localBill
}

/**
 * Update/add items to an existing Open Bill (either offline-created or server-synced) while offline
 */
export async function enqueueOfflineOpenBillUpdate(billId, payload) {
  await hydrateOfflineStore()

  const now = new Date()
  const existingBill = await idbGet(STORES.OPEN_BILLS, billId)
  const normalizedItems = (payload.items || []).map((item, idx) => ({
    id_transaction_item: item.id_transaction_item || `local-item-${Date.now()}-${idx}`,
    menuName: item.name || item.menuName,
    name: item.name || item.menuName,
    quantity: Math.round(Number(item.quantity || 1)),
    price: Number(item.price || 0),
    notes: item.notes || null,
    id_menu: item.id_menu || undefined,
  }))

  // Preserve original serverSignature so server can detect concurrent modifications
  const baseServerSignature =
    existingBill?.serverSignature ||
    (existingBill && !existingBill.isOfflineCreated ? computeBillSignature(existingBill) : null)

  const updatedBill = {
    ...(existingBill || {}),
    id_transaction: billId,
    orderNo: existingBill?.orderNo || `BILL-OFF-${String(billId).slice(-4)}`,
    orderType: 'Makan di tempat',
    paymentType: 'OPEN_BILL',
    totalAmount: Number(payload.totalAmount || 0),
    customerName: payload.customerName || existingBill?.customerName || 'Pelanggan Umum',
    notes: payload.notes !== undefined ? payload.notes : existingBill?.notes || '',
    cashierName: payload.cashierName || existingBill?.cashierName || 'Kasir',
    status: 'open',
    createdAt: existingBill?.createdAt || now.toISOString(),
    items: normalizedItems,
    isOfflineCreated: Boolean(existingBill?.isOfflineCreated || isLocalBillId(billId)),
    isOfflineModified: true,
    syncStatus: 'pending',
    serverSignature: baseServerSignature,
    serverTotalAmount: existingBill?.serverTotalAmount ?? existingBill?.totalAmount,
  }

  await idbPut(STORES.OPEN_BILLS, updatedBill)

  // If this bill was created offline and its CREATE_OPEN_BILL op is still pending,
  // compact the update directly into the pending CREATE_OPEN_BILL payload!
  const pendingCreate = queueCache.find(
    (q) => q.opType === 'CREATE_OPEN_BILL' && String(q.localBillId) === String(billId) && q.syncStatus === 'pending'
  )
  if (pendingCreate) {
    const compacted = {
      ...pendingCreate,
      totalAmount: updatedBill.totalAmount,
      customerName: updatedBill.customerName,
      items: normalizedItems,
      payload: {
        ...pendingCreate.payload,
        ...payload,
        items: normalizedItems,
      },
      timestamp: now.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
    }
    await idbPut(STORES.SYNC_QUEUE, compacted)
  } else {
    // Also coalesce any previous pending UPDATE_OPEN_BILL for the same billId (preserving original expectedSignature!)
    const prevUpdate = queueCache.find(
      (q) => q.opType === 'UPDATE_OPEN_BILL' && String(q.billId) === String(billId) && q.syncStatus === 'pending'
    )
    const opId = prevUpdate ? prevUpdate.opId : `OP-UPD-${billId}-${Date.now()}`
    const op = {
      opId,
      tempId: opId,
      opType: 'UPDATE_OPEN_BILL',
      entityId: String(billId),
      billId,
      orderNo: updatedBill.orderNo,
      createdAt: prevUpdate ? prevUpdate.createdAt : now.toISOString(),
      timestamp: now.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
      isOffline: true,
      syncStatus: 'pending',
      syncError: null,
      method: 'EDIT BILL',
      totalAmount: updatedBill.totalAmount,
      customerName: updatedBill.customerName,
      orderType: updatedBill.orderType,
      items: normalizedItems,
      expectedSignature: prevUpdate?.expectedSignature || baseServerSignature,
      conflictStrategy: 'check',
      payload: {
        ...payload,
        orderType: 'Makan di tempat',
        items: normalizedItems,
      },
    }
    await idbPut(STORES.SYNC_QUEUE, op)
  }

  await refreshCachesFromDB()
  await registerBackgroundSync()
  console.log('[OFFLINE-OPEN-BILL] Updated offline Open Bill in IndexedDB:', billId)
  return updatedBill
}

/**
 * Cancel/Delete an Open Bill while offline
 */
export async function enqueueOfflineOpenBillCancel(billId) {
  await hydrateOfflineStore()

  const existingBill = await idbGet(STORES.OPEN_BILLS, billId)
  await idbDelete(STORES.OPEN_BILLS, billId)

  // If this bill was created offline and never synced to server yet, simply drop all its local ops!
  const pendingCreate = queueCache.find(
    (q) => q.opType === 'CREATE_OPEN_BILL' && String(q.localBillId) === String(billId)
  )
  if (pendingCreate) {
    const related = queueCache.filter((q) => String(q.entityId) === String(billId))
    for (const r of related) {
      await idbDelete(STORES.SYNC_QUEUE, r.opId)
    }
    await refreshCachesFromDB()
    console.log('[OFFLINE-OPEN-BILL] Compacted local-only Open Bill cancel:', billId)
    return { compacted: true }
  }

  // Otherwise drop any pending local edits for this server bill and enqueue DELETE
  const pendingUpdates = queueCache.filter(
    (q) => q.opType === 'UPDATE_OPEN_BILL' && String(q.billId) === String(billId)
  )
  for (const u of pendingUpdates) {
    await idbDelete(STORES.SYNC_QUEUE, u.opId)
  }

  const now = new Date()
  const opId = `OP-DEL-${billId}-${Date.now()}`
  const op = {
    opId,
    tempId: opId,
    opType: 'CANCEL_OPEN_BILL',
    entityId: String(billId),
    billId,
    orderNo: existingBill?.orderNo || `BILL-${billId}`,
    createdAt: now.toISOString(),
    timestamp: now.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
    isOffline: true,
    syncStatus: 'pending',
    syncError: null,
    method: 'BATAL BILL',
    totalAmount: existingBill?.totalAmount || 0,
    customerName: existingBill?.customerName || 'Open Bill',
    orderType: existingBill?.orderType || 'Makan di tempat',
    items: existingBill?.items || [],
    payload: {},
  }

  await idbPut(STORES.SYNC_QUEUE, op)
  await refreshCachesFromDB()
  await registerBackgroundSync()
  return op
}

/**
 * Merge fresh server open bills with locally created/modified/deleted offline open bills in IndexedDB.
 */
export async function mergeServerAndOfflineOpenBills(serverBills = []) {
  await hydrateOfflineStore()

  const cancelledOrPaidIds = new Set(
    queueCache
      .filter((q) => q.opType === 'PAY_OPEN_BILL' || q.opType === 'CANCEL_OPEN_BILL')
      .map((q) => String(q.billId))
  )
  const modifiedByBillId = new Map(
    queueCache
      .filter((q) => q.opType === 'UPDATE_OPEN_BILL')
      .map((q) => [String(q.billId), q])
  )
  const conflictEntityIds = new Set(
    conflictsCache.map((c) => String(c.localOperation?.billId || c.localOperation?.entityId || ''))
  )

  const merged = []
  const seenIds = new Set()

  // 1. Server bills (applying any pending local modifications & hiding locally paid/cancelled ones)
  for (const sb of serverBills) {
    const idStr = String(sb.id_transaction)
    if (cancelledOrPaidIds.has(idStr)) continue
    seenIds.add(idStr)

    const serverSig = computeBillSignature(sb)
    const pendingMod = modifiedByBillId.get(idStr)
    const hasConflict = conflictEntityIds.has(idStr)

    const entry = pendingMod
      ? {
          ...sb,
          items: pendingMod.items || sb.items,
          totalAmount: pendingMod.totalAmount ?? sb.totalAmount,
          customerName: pendingMod.customerName || sb.customerName,
          notes: pendingMod.payload?.notes ?? sb.notes,
          isOfflineCreated: false,
          isOfflineModified: true,
          syncStatus: hasConflict ? 'conflict' : 'pending',
          hasConflict,
          serverSignature: pendingMod.expectedSignature || serverSig,
          serverTotalAmount: sb.totalAmount,
        }
      : {
          ...sb,
          isOfflineCreated: false,
          isOfflineModified: false,
          syncStatus: 'synced',
          hasConflict,
          serverSignature: serverSig,
          serverTotalAmount: sb.totalAmount,
        }

    merged.push(entry)
    await idbPut(STORES.OPEN_BILLS, entry)
  }

  // 2. Keep locally created offline Open Bills that haven't been synced yet
  const currentStored = await idbGetAll(STORES.OPEN_BILLS)
  for (const lb of currentStored) {
    const idStr = String(lb.id_transaction)
    if (lb.isOfflineCreated && !cancelledOrPaidIds.has(idStr) && !seenIds.has(idStr)) {
      const hasConflict = conflictEntityIds.has(idStr)
      const entry = { ...lb, hasConflict }
      merged.unshift(entry)
    } else if (!lb.isOfflineCreated && !seenIds.has(idStr)) {
      // Server bill is no longer open on server — remove stale snapshot unless referenced by conflict
      if (!conflictEntityIds.has(idStr)) {
        await idbDelete(STORES.OPEN_BILLS, lb.id_transaction)
      }
    }
  }

  // Mirror to legacy localStorage as lightweight backup
  try {
    localStorage.setItem(LEGACY_BILLS_KEY, JSON.stringify(merged))
  } catch (_) {}

  await refreshCachesFromDB()
  return merged
}

export async function removeOfflineTransaction(opId) {
  await idbDelete(STORES.SYNC_QUEUE, opId)
  await refreshCachesFromDB()
}

export async function clearOfflineQueue() {
  await idbClear(STORES.SYNC_QUEUE)
  await refreshCachesFromDB()
}

// ─── Conflict Recording & Resolution Engine ───────────────────────────────────

async function recordConflict(op, code, message, serverBill = null) {
  const conflictId = `CONF-${op.opId}`
  const conflict = {
    conflictId,
    opId: op.opId,
    opType: op.opType,
    code: code || 'SYNC_CONFLICT',
    message: message || 'Terjadi konflik data saat sinkronisasi ke server.',
    localOperation: op,
    serverBill,
    createdAt: new Date().toISOString(),
  }
  await idbPut(STORES.CONFLICTS, conflict)
  await idbPut(STORES.SYNC_QUEUE, { ...op, syncStatus: 'conflict', syncError: conflict.message })
  await refreshCachesFromDB()
  return conflict
}

/**
 * Resolve a recorded conflict with a user-selected strategy:
 * - 'merge_items':            Merge local offline items + server Open Bill items
 * - 'client_wins':            Force overwrite server Open Bill with local offline version
 * - 'server_wins':            Discard local offline operation and keep latest server state
 * - 'recreate_bill':          Re-create the Open Bill on server from local offline data
 * - 'create_new_transaction': Save the offline payment as a brand-new standalone transaction
 * - 'pay_server_amount':      Settle the server Open Bill using server's latest total amount
 */
export async function resolveOfflineConflict(conflictId, strategy, fetchWithAuth) {
  await hydrateOfflineStore()
  const conflict = await idbGet(STORES.CONFLICTS, conflictId)
  if (!conflict) return { ok: false, error: 'Konflik tidak ditemukan' }

  const op = conflict.localOperation
  const resolvedBillId = op.billId ? await resolveServerId(op.billId) : null

  try {
    if (strategy === 'server_wins') {
      // Discard local op & conflict; server wins
      await idbDelete(STORES.CONFLICTS, conflictId)
      await idbDelete(STORES.SYNC_QUEUE, op.opId)
      if (op.billId) {
        if (conflict.serverBill && conflict.serverBill.status === 'open') {
          await idbPut(STORES.OPEN_BILLS, {
            ...conflict.serverBill,
            isOfflineCreated: false,
            isOfflineModified: false,
            syncStatus: 'synced',
            hasConflict: false,
            serverSignature: computeBillSignature(conflict.serverBill),
            serverTotalAmount: conflict.serverBill.totalAmount,
          })
        } else {
          await idbDelete(STORES.OPEN_BILLS, op.billId)
        }
      }
      await refreshCachesFromDB()
      return { ok: true, resolution: 'server_wins' }
    }

    if (strategy === 'merge_items' || strategy === 'client_wins') {
      if (!resolvedBillId) return { ok: false, error: 'ID tagihan server tidak valid' }
      const res = await fetchWithAuth(`/api/open-bills/${resolvedBillId}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...op.payload,
          conflictStrategy: strategy,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return { ok: false, error: err.error || `Gagal menyelesaikan konflik (${res.status})` }
      }
      const updated = await res.json()
      await idbDelete(STORES.CONFLICTS, conflictId)
      await idbDelete(STORES.SYNC_QUEUE, op.opId)
      await idbPut(STORES.OPEN_BILLS, {
        ...updated,
        isOfflineCreated: false,
        isOfflineModified: false,
        syncStatus: 'synced',
        hasConflict: false,
        serverSignature: computeBillSignature(updated),
        serverTotalAmount: updated.totalAmount,
      })
      await refreshCachesFromDB()
      return { ok: true, resolution: strategy, data: updated }
    }

    if (strategy === 'recreate_bill') {
      const res = await fetchWithAuth('/api/open-bills', {
        method: 'POST',
        body: JSON.stringify({
          ...op.payload,
          orderType: 'Makan di tempat',
          clientOfflineId: `RECREATE-${op.opId}`,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return { ok: false, error: err.error || `Gagal membuat ulang Open Bill (${res.status})` }
      }
      const created = await res.json()
      if (op.billId) {
        await saveLocalIdMapping(op.billId, created.id_transaction)
        await idbDelete(STORES.OPEN_BILLS, op.billId)
      }
      await idbDelete(STORES.CONFLICTS, conflictId)
      await idbDelete(STORES.SYNC_QUEUE, op.opId)
      await idbPut(STORES.OPEN_BILLS, {
        ...created,
        isOfflineCreated: false,
        isOfflineModified: false,
        syncStatus: 'synced',
        hasConflict: false,
        serverSignature: computeBillSignature(created),
        serverTotalAmount: created.totalAmount,
      })
      await refreshCachesFromDB()
      return { ok: true, resolution: 'recreate_bill', data: created }
    }

    if (strategy === 'pay_server_amount') {
      if (!resolvedBillId) return { ok: false, error: 'ID tagihan server tidak valid' }
      const res = await fetchWithAuth(`/api/open-bills/${resolvedBillId}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          paymentType: op.method || op.payload?.paymentType || 'CASH',
          conflictStrategy: 'client_wins',
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return { ok: false, error: err.error || `Gagal melunasi tagihan (${res.status})` }
      }
      const paid = await res.json()
      await idbDelete(STORES.CONFLICTS, conflictId)
      await idbDelete(STORES.SYNC_QUEUE, op.opId)
      if (op.billId) await idbDelete(STORES.OPEN_BILLS, op.billId)
      await refreshCachesFromDB()
      return { ok: true, resolution: 'pay_server_amount', data: paid }
    }

    if (strategy === 'create_new_transaction') {
      const txPayload = {
        orderType: op.orderType || op.payload?.orderType || 'Makan di tempat',
        paymentType: op.method || op.payload?.paymentType || 'CASH',
        totalAmount: op.totalAmount || op.payload?.totalAmount || 0,
        notes: `${op.notes || op.payload?.notes || ''} [Resolusi Offline ${op.orderNo}]`.trim(),
        customerName: op.customerName || op.payload?.customerName || 'Umum / Guest',
        cashierName: op.payload?.cashierName || 'Kasir',
        items: (op.items || op.payload?.items || []).map((i) => ({
          name: i.menuName || i.name,
          price: Number(i.price || 0),
          quantity: Math.round(Number(i.quantity || 1)),
          notes: i.notes || null,
          id_menu: i.id_menu || undefined,
        })),
        clientOfflineId: `NEW-TX-${op.opId}`,
      }
      const res = await fetchWithAuth('/api/transactions', {
        method: 'POST',
        body: JSON.stringify(txPayload),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return { ok: false, error: err.error || `Gagal menyimpan transaksi baru (${res.status})` }
      }
      const saved = await res.json()
      await idbDelete(STORES.CONFLICTS, conflictId)
      await idbDelete(STORES.SYNC_QUEUE, op.opId)
      if (op.billId) await idbDelete(STORES.OPEN_BILLS, op.billId)
      await refreshCachesFromDB()
      return { ok: true, resolution: 'create_new_transaction', data: saved }
    }

    return { ok: false, error: `Strategi resolusi tidak dikenal: ${strategy}` }
  } catch (netErr) {
    return { ok: false, error: 'Gagal menghubungi server. Pastikan perangkat sedang online.' }
  }
}

// ─── Sequential FIFO Synchronization Engine ──────────────────────────────────

export async function syncOfflineQueue(fetchWithAuth) {
  await hydrateOfflineStore()

  if (isSyncing) {
    return {
      syncedCount: 0,
      conflictCount: conflictsCache.length,
      remainingCount: queueCache.length,
      inProgress: true,
    }
  }

  const pendingOps = queueCache.filter((q) => q.syncStatus !== 'conflict')
  if (pendingOps.length === 0) {
    return {
      syncedCount: 0,
      conflictCount: conflictsCache.length,
      remainingCount: queueCache.length,
      errors: [],
    }
  }

  isSyncing = true
  let syncedCount = 0
  let newConflicts = 0
  const errors = []

  console.log(`[OFFLINE-SYNC] Starting FIFO sync of ${pendingOps.length} IndexedDB operations...`)

  try {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : ''
    await saveSyncMeta(API, token)

    for (const op of pendingOps) {
      try {
        let res
        const opType = op.opType || (op.isOpenBillPayment ? 'PAY_OPEN_BILL' : 'CREATE_TRANSACTION')

        if (opType === 'CREATE_TRANSACTION') {
          res = await fetchWithAuth('/api/transactions', {
            method: 'POST',
            body: JSON.stringify({ ...op.payload, clientOfflineId: op.opId }),
          })
        } else if (opType === 'CREATE_OPEN_BILL') {
          res = await fetchWithAuth('/api/open-bills', {
            method: 'POST',
            body: JSON.stringify({ ...op.payload, clientOfflineId: op.opId }),
          })
        } else if (opType === 'UPDATE_OPEN_BILL') {
          const targetId = await resolveServerId(op.billId)
          if (!targetId) {
            console.warn('[OFFLINE-SYNC] Waiting for parent CREATE_OPEN_BILL mapping for:', op.billId)
            continue
          }
          res = await fetchWithAuth(`/api/open-bills/${targetId}`, {
            method: 'PUT',
            body: JSON.stringify({
              ...op.payload,
              expectedSignature: op.expectedSignature || undefined,
              conflictStrategy: op.conflictStrategy || 'check',
            }),
          })
        } else if (opType === 'PAY_OPEN_BILL') {
          const targetId = await resolveServerId(op.billId)
          if (!targetId) {
            console.warn('[OFFLINE-SYNC] Waiting for parent CREATE_OPEN_BILL mapping for pay:', op.billId)
            continue
          }
          res = await fetchWithAuth(`/api/open-bills/${targetId}/pay`, {
            method: 'POST',
            body: JSON.stringify({
              paymentType: op.method || op.payload?.paymentType || 'CASH',
              expectedTotalAmount: op.expectedTotalAmount,
              expectedSignature: op.expectedSignature || undefined,
              conflictStrategy: op.conflictStrategy || 'check',
            }),
          })
        } else if (opType === 'CANCEL_OPEN_BILL') {
          const targetId = await resolveServerId(op.billId)
          if (!targetId) {
            // Never existed on server; safe to remove
            await idbDelete(STORES.SYNC_QUEUE, op.opId)
            syncedCount++
            continue
          }
          res = await fetchWithAuth(`/api/open-bills/${targetId}`, {
            method: 'DELETE',
          })
        } else {
          continue
        }

        if (res.ok) {
          const saved = await res.json().catch(() => ({}))
          if (opType === 'CREATE_OPEN_BILL' && op.localBillId && saved.id_transaction) {
            await saveLocalIdMapping(op.localBillId, saved.id_transaction)
            await idbDelete(STORES.OPEN_BILLS, op.localBillId)
            await idbPut(STORES.OPEN_BILLS, {
              ...saved,
              isOfflineCreated: false,
              isOfflineModified: false,
              syncStatus: 'synced',
              hasConflict: false,
              serverSignature: computeBillSignature(saved),
              serverTotalAmount: saved.totalAmount,
            })
          } else if (opType === 'UPDATE_OPEN_BILL' && saved.id_transaction) {
            await idbPut(STORES.OPEN_BILLS, {
              ...saved,
              isOfflineCreated: false,
              isOfflineModified: false,
              syncStatus: 'synced',
              hasConflict: false,
              serverSignature: computeBillSignature(saved),
              serverTotalAmount: saved.totalAmount,
            })
          } else if (opType === 'PAY_OPEN_BILL' || opType === 'CANCEL_OPEN_BILL') {
            if (op.billId) await idbDelete(STORES.OPEN_BILLS, op.billId)
          }

          await idbDelete(STORES.SYNC_QUEUE, op.opId)
          syncedCount++
        } else if (res.status === 409) {
          const errData = await res.json().catch(() => ({}))
          console.warn(`[OFFLINE-SYNC] Conflict 409 on ${op.orderNo}:`, errData.code, errData.error)
          await recordConflict(op, errData.code, errData.error, errData.serverBill || null)
          newConflicts++
        } else if (res.status === 401 || res.status === 403) {
          // Auth expired: halt sync loop without discarding queue!
          console.warn('[OFFLINE-SYNC] Auth error during sync, keeping queue intact.')
          break
        } else if (res.status >= 400 && res.status < 500) {
          const errData = await res.json().catch(() => ({}))
          const errorMsg = errData.error || `Server HTTP ${res.status}`
          console.warn(`[OFFLINE-SYNC] Unrecoverable 4xx on ${op.orderNo}:`, errorMsg)
          await recordConflict(op, 'SERVER_REJECTED', errorMsg, null)
          errors.push({ orderNo: op.orderNo, error: errorMsg })
          newConflicts++
        } else {
          // 5xx Server Error — keep in queue & re-register Background Sync
          await registerBackgroundSync()
          break
        }
      } catch (networkError) {
        console.warn(`[OFFLINE-SYNC] Network error while syncing ${op.orderNo}:`, networkError.message)
        await registerBackgroundSync()
        break
      }
    }
  } finally {
    isSyncing = false
    await refreshCachesFromDB()
  }

  const remainingCount = queueCache.length
  const conflictCount = conflictsCache.length
  console.log(
    `[OFFLINE-SYNC] Complete. Synced: ${syncedCount}, New Conflicts: ${newConflicts}, Remaining: ${remainingCount}`
  )

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('offline-sync-completed', {
        detail: { syncedCount, newConflicts, conflictCount, remainingCount, errors },
      })
    )
  }

  return { syncedCount, newConflicts, conflictCount, remainingCount, errors }
}

/**
 * Initialize IndexedDB hydration, Background Sync SW message listener, online listener, and periodic fallback
 */
export function initOfflineSync(fetchWithAuth, onSynced = null) {
  if (typeof window === 'undefined') return () => {}

  const runSync = async () => {
    const result = await syncOfflineQueue(fetchWithAuth)
    if (onSynced && (result.syncedCount > 0 || result.newConflicts > 0)) {
      onSynced(result)
    }
  }

  const handleOnline = async () => {
    console.log('[OFFLINE-SYNC] Connection restored. Triggering IndexedDB FIFO sync...')
    await runSync()
  }

  const handleSwMessage = async (event) => {
    if (event.data && event.data.type === 'TRIGGER_OFFLINE_SYNC') {
      console.log('[BG-SYNC] Received Background Sync wake-up from Service Worker')
      await runSync()
    }
  }

  window.addEventListener('online', handleOnline)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', handleSwMessage)
  }

  // Hydrate IndexedDB immediately, then sync if online
  hydrateOfflineStore().then(() => {
    if (navigator.onLine && queueCache.some((q) => q.syncStatus !== 'conflict')) {
      runSync()
    }
  })

  // Periodic fallback every 30s when online and pending items exist
  const interval = setInterval(async () => {
    if (navigator.onLine && queueCache.some((q) => q.syncStatus !== 'conflict') && !isSyncing) {
      await runSync()
    }
  }, 30000)

  return () => {
    window.removeEventListener('online', handleOnline)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage)
    }
    clearInterval(interval)
  }
}
