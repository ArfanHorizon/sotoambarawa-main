import { PrismaClient } from '@prisma/client';
import { getNotificationConfig } from './notificationService';

const prisma = new PrismaClient();

const EXCLUDED_STATUS = ['refund', 'cancelled', 'open', 'pending'];

const rp = (n: number) => `Rp${Math.round(n || 0).toLocaleString('id-ID')}`;
const esc = (s: any) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = (v: any) => (typeof v === 'number' ? v : parseFloat(v) || 0);

type Period = 'today' | 'week' | 'month';

function periodRange(period: Period) {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  let start: Date;
  let label: string;
  if (period === 'today') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    label = `Hari Ini (${now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })})`;
  } else if (period === 'week') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    label = `7 Hari Terakhir (${start.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })} - ${now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })})`;
  } else {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    label = `Bulan ${now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`;
  }
  return { start, end, label };
}

async function loadMenus() {
  const menus = await prisma.menu.findMany();
  const byId = new Map<number, any>(menus.map(m => [m.id_menu, m]));
  const byName = new Map<string, any>(menus.map(m => [m.name.trim().toLowerCase(), m]));
  return { menus, byId, byName };
}

function unitCost(item: any, byId: Map<number, any>, byName: Map<string, any>): number {
  if (num(item.costPrice) > 0) return num(item.costPrice);
  let m = item.id_menu ? byId.get(item.id_menu) : null;
  if (!m) {
    const raw = String(item.menuName || '').trim().toLowerCase();
    m = byName.get(raw) || (raw.includes('(') ? byName.get(raw.split('(')[0].trim()) : null);
  }
  return m ? num(m.costPrice) : 0;
}

export async function buildFinancialSummary(period: Period): Promise<string> {
  const { start, end, label } = periodRange(period);
  const [trx, expenses, { byId, byName }] = await Promise.all([
    prisma.transaction.findMany({ where: { createdAt: { gte: start, lte: end } }, include: { items: true } }),
    prisma.expense.findMany({ where: { date: { gte: start, lte: end } } }),
    loadMenus()
  ]);

  const paid = trx.filter(t => !EXCLUDED_STATUS.includes(t.status));
  const refunds = trx.filter(t => t.status === 'refund');
  const sales = paid.reduce((s, t) => s + num(t.totalAmount), 0);
  const cogs = paid.reduce((s, t) => s + t.items.reduce((a, it) => a + unitCost(it, byId, byName) * it.quantity, 0), 0);
  const gross = sales - cogs;
  const exp = expenses.reduce((s, e) => s + num(e.amount), 0);
  const net = gross - exp;
  const margin = sales > 0 ? ((gross / sales) * 100).toFixed(1) : '0.0';
  const portions = paid.reduce((s, t) => s + t.items.reduce((a, it) => a + it.quantity, 0), 0);

  const cash = paid.filter(t => String(t.paymentType).toUpperCase() === 'CASH');
  const nonCash = paid.filter(t => String(t.paymentType).toUpperCase() !== 'CASH');

  return `📊 <b>LAPORAN KEUANGAN</b>
<i>${esc(label)}</i>

💰 <b>Penjualan (Omzet):</b> ${rp(sales)}
🧾 Transaksi lunas: ${paid.length} (${portions} porsi)
📦 <b>Total Modal (HPP):</b> ${rp(cogs)}
📈 <b>Laba Kotor:</b> ${rp(gross)} (${margin}%)
💸 <b>Pengeluaran Ops.:</b> ${rp(exp)} (${expenses.length} catatan)
✅ <b>Laba Bersih:</b> ${rp(net)}

💳 Tunai: ${cash.length} trx · ${rp(cash.reduce((s, t) => s + num(t.totalAmount), 0))}
📱 Non-Tunai: ${nonCash.length} trx · ${rp(nonCash.reduce((s, t) => s + num(t.totalAmount), 0))}
↩️ Refund: ${refunds.length} trx · ${rp(refunds.reduce((s, t) => s + num(t.totalAmount), 0))}`;
}

export async function buildTopProducts(period: Period): Promise<string> {
  const { start, end, label } = periodRange(period);
  const [trx, { byId, byName }] = await Promise.all([
    prisma.transaction.findMany({
      where: { createdAt: { gte: start, lte: end }, status: { notIn: EXCLUDED_STATUS } },
      include: { items: true }
    }),
    loadMenus()
  ]);
  const map = new Map<string, { qty: number; rev: number; profit: number }>();
  trx.forEach(t => t.items.forEach(it => {
    const cur = map.get(it.menuName) || { qty: 0, rev: 0, profit: 0 };
    const rev = num(it.price) * it.quantity;
    cur.qty += it.quantity;
    cur.rev += rev;
    cur.profit += rev - unitCost(it, byId, byName) * it.quantity;
    map.set(it.menuName, cur);
  }));
  const top = [...map.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 8);
  if (top.length === 0) return `🏆 <b>PRODUK TERLARIS</b>\n<i>${esc(label)}</i>\n\nBelum ada penjualan pada periode ini.`;
  const lines = top.map(([name, d], i) => `${i + 1}. <b>${esc(name)}</b>\n    ${d.qty} porsi · ${rp(d.rev)} · laba ${rp(d.profit)}`);
  return `🏆 <b>PRODUK TERLARIS</b>\n<i>${esc(label)}</i>\n\n${lines.join('\n')}`;
}

export async function buildOnlineOrders(): Promise<string> {
  const orders = await prisma.transaction.findMany({
    where: { orderNo: { startsWith: 'ONL-' }, status: { in: ['pending', 'confirmed'] } },
    include: { items: true },
    orderBy: { createdAt: 'asc' }
  });
  if (orders.length === 0) return '🛍️ <b>PESANAN ONLINE</b>\n\nTidak ada pesanan online yang aktif.';
  const lines = orders.slice(0, 10).map(o => {
    const status = o.status === 'pending' ? '⏳ Menunggu Pembayaran' : '🍳 Dimasak';
    const items = o.items.map(i => `${i.quantity}x ${i.menuName}${i.notes ? ` (${i.notes})` : ''}`).join(', ');
    return `<b>#${o.queueNo ?? '-'} ${esc(o.customerName)}</b> — ${status}\n${esc(o.orderNo)} · ${rp(num(o.totalAmount))}\n${esc(items)}`;
  });
  return `🛍️ <b>PESANAN ONLINE AKTIF (${orders.length})</b>\n<i>Urut dari yang masuk lebih dulu</i>\n\n${lines.join('\n\n')}`;
}

export async function buildOpenBills(): Promise<string> {
  const bills = await prisma.transaction.findMany({
    where: { status: 'open' },
    include: { items: true },
    orderBy: { createdAt: 'asc' }
  });
  if (bills.length === 0) return '🧾 <b>OPEN BILL</b>\n\nTidak ada tagihan open bill aktif.';
  const total = bills.reduce((s, b) => s + num(b.totalAmount), 0);
  const lines = bills.slice(0, 10).map(b =>
    `<b>${esc(b.customerName)}</b> · Antrean #${b.queueNo ?? '-'}\n${b.items.map(i => `${i.quantity}x ${i.menuName}`).join(', ')}\nTagihan: ${rp(num(b.totalAmount))}`
  );
  return `🧾 <b>OPEN BILL AKTIF (${bills.length})</b>\nTotal belum lunas: <b>${rp(total)}</b>\n\n${lines.join('\n\n')}`;
}

export async function buildStockStatus(): Promise<string> {
  const menus = await prisma.menu.findMany({ where: { trackStock: true }, orderBy: { stock: 'asc' } });
  if (menus.length === 0) return '📦 <b>STOK MENU</b>\n\nTidak ada menu dengan pelacakan stok.';
  const lines = menus.slice(0, 20).map(m => {
    const limit = m.minStock > 0 ? m.minStock : 5;
    const icon = m.stock <= 0 ? '🔴' : m.stock <= limit ? '🟠' : '🟢';
    return `${icon} ${esc(m.name)}: <b>${m.stock}</b> porsi`;
  });
  const critical = menus.filter(m => m.stock <= (m.minStock > 0 ? m.minStock : 5)).length;
  return `📦 <b>STOK MENU</b>\nMenu kritis / habis: <b>${critical}</b>\n\n${lines.join('\n')}`;
}

export async function buildRestockAdvice(): Promise<string> {
  const since = new Date();
  since.setDate(since.getDate() - 7);
  since.setHours(0, 0, 0, 0);
  const [menus, trx] = await Promise.all([
    prisma.menu.findMany({ where: { trackStock: true } }),
    prisma.transaction.findMany({
      where: { createdAt: { gte: since }, status: { notIn: EXCLUDED_STATUS } },
      include: { items: true }
    })
  ]);
  const activeDays = Math.max(1, new Set(trx.map(t => new Date(t.createdAt).toISOString().slice(0, 10))).size);
  const sold = new Map<number, number>();
  trx.forEach(t => t.items.forEach(it => {
    if (it.id_menu) sold.set(it.id_menu, (sold.get(it.id_menu) || 0) + it.quantity);
  }));

  const rows = menus.map(m => {
    const qty = sold.get(m.id_menu) || 0;
    const avg = qty > 0 ? Math.max(1, Math.round(qty / activeDays)) : 0;
    const min = m.minStock > 0 ? m.minStock : 5;
    const target = Math.max(min * 2, avg * 3);
    const days = m.stock <= 0 ? 0 : avg > 0 ? Math.max(1, Math.round(m.stock / avg)) : null;
    const need = m.stock <= min || (days !== null && days <= 3) ? Math.max(min, target - m.stock) : 0;
    return { m, qty, avg, days, need };
  }).filter(r => r.need > 0).sort((a, b) => (a.days ?? 99) - (b.days ?? 99));

  if (rows.length === 0) return '🔔 <b>REKOMENDASI RESTOK</b>\n\nSemua stok aman untuk operasional beberapa hari ke depan.';
  const lines = rows.slice(0, 12).map(r =>
    `• <b>${esc(r.m.name)}</b>: sisa ${r.m.stock}, terjual ${r.qty} (7 hari), ~${r.avg}/hari${r.days !== null ? `, habis ~${r.days} hari` : ''}\n   ➜ Saran restok <b>+${r.need} porsi</b>`
  );
  return `🔔 <b>REKOMENDASI RESTOK</b>\n<i>Berdasarkan ${activeDays} hari aktif penjualan</i>\n\n${lines.join('\n')}`;
}

export async function buildExpenses(period: Period): Promise<string> {
  const { start, end, label } = periodRange(period);
  const list = await prisma.expense.findMany({ where: { date: { gte: start, lte: end } }, orderBy: { date: 'desc' } });
  if (list.length === 0) return `💸 <b>PENGELUARAN</b>\n<i>${esc(label)}</i>\n\nBelum ada catatan pengeluaran.`;
  const total = list.reduce((s, e) => s + num(e.amount), 0);
  const lines = list.slice(0, 15).map(e =>
    `• ${new Date(e.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })} — ${esc(e.description)}: <b>${rp(num(e.amount))}</b>`
  );
  return `💸 <b>PENGELUARAN OPERASIONAL</b>\n<i>${esc(label)}</i>\nTotal: <b>${rp(total)}</b> (${list.length} catatan)\n\n${lines.join('\n')}`;
}

export async function buildRecentTransactions(): Promise<string> {
  const list = await prisma.transaction.findMany({
    where: { status: { notIn: ['open', 'pending'] } },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
    take: 8
  });
  if (list.length === 0) return '🧾 <b>TRANSAKSI TERAKHIR</b>\n\nBelum ada transaksi.';
  const lines = list.map(t =>
    `<b>${esc(t.orderNo || `TRX-${t.id_transaction}`)}</b> · ${new Date(t.createdAt).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}\n${esc(t.customerName)} · ${esc(t.paymentType)} · <b>${rp(num(t.totalAmount))}</b>${t.status === 'refund' ? ' (REFUND)' : ''}\n${esc(t.items.map(i => `${i.quantity}x ${i.menuName}`).join(', '))}`
  );
  return `🧾 <b>TRANSAKSI TERAKHIR</b>\n\n${lines.join('\n\n')}`;
}

// ─── Telegram transport ─────────────────────────────────────────────
const MAIN_MENU = {
  inline_keyboard: [
    [{ text: '📊 Hari Ini', callback_data: 'sum_today' }, { text: '📅 7 Hari', callback_data: 'sum_week' }, { text: '🗓️ Bulan Ini', callback_data: 'sum_month' }],
    [{ text: '🛍️ Pesanan Online', callback_data: 'online' }, { text: '🧾 Open Bill', callback_data: 'openbill' }],
    [{ text: '🏆 Terlaris', callback_data: 'top_week' }, { text: '📦 Stok', callback_data: 'stock' }],
    [{ text: '🔔 Saran Restok', callback_data: 'restock' }, { text: '💸 Pengeluaran', callback_data: 'exp_month' }],
    [{ text: '🧾 Transaksi Terakhir', callback_data: 'recent' }]
  ]
};

async function tg(token: string, method: string, payload: any) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json().catch(() => ({}));
}

async function sendChunked(token: string, chatId: string | number, text: string, withMenu = true) {
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > 3800) {
    let cut = rest.lastIndexOf('\n\n', 3800);
    if (cut < 500) cut = 3800;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  chunks.push(rest);
  for (let i = 0; i < chunks.length; i++) {
    await tg(token, 'sendMessage', {
      chat_id: chatId,
      text: chunks[i],
      parse_mode: 'HTML',
      ...(withMenu && i === chunks.length - 1 ? { reply_markup: MAIN_MENU } : {})
    });
  }
}

async function resolveAction(action: string): Promise<string | null> {
  switch (action) {
    case 'sum_today': return buildFinancialSummary('today');
    case 'sum_week': return buildFinancialSummary('week');
    case 'sum_month': return buildFinancialSummary('month');
    case 'online': return buildOnlineOrders();
    case 'openbill': return buildOpenBills();
    case 'top_week': return buildTopProducts('week');
    case 'top_today': return buildTopProducts('today');
    case 'top_month': return buildTopProducts('month');
    case 'stock': return buildStockStatus();
    case 'restock': return buildRestockAdvice();
    case 'exp_month': return buildExpenses('month');
    case 'exp_today': return buildExpenses('today');
    case 'recent': return buildRecentTransactions();
    default: return null;
  }
}

const COMMANDS: Record<string, string> = {
  '/hari': 'sum_today', '/minggu': 'sum_week', '/bulan': 'sum_month',
  '/pesanan': 'online', '/openbill': 'openbill', '/terlaris': 'top_week',
  '/stok': 'stock', '/restok': 'restock', '/pengeluaran': 'exp_month', '/transaksi': 'recent'
};

const HELP = `🍜 <b>Soto Bening Ambarawa — Bot Owner</b>

Pilih menu di bawah atau gunakan perintah:
/hari — Laporan keuangan hari ini
/minggu — Laporan 7 hari terakhir
/bulan — Laporan bulan ini
/pesanan — Pesanan online aktif
/openbill — Tagihan open bill
/terlaris — Produk terlaris (7 hari)
/stok — Status stok menu
/restok — Rekomendasi restok
/pengeluaran — Pengeluaran bulan ini
/transaksi — Transaksi terakhir`;

export async function handleTelegramUpdate(update: any) {
  const { telegramToken, telegramChatId } = await getNotificationConfig();
  if (!telegramToken) return;

  const chatId = update.message?.chat?.id ?? update.callback_query?.message?.chat?.id;
  if (!chatId) return;

  // Hanya owner (chat id terdaftar) yang boleh mengakses data bisnis
  if (telegramChatId && String(chatId) !== String(telegramChatId)) {
    if (update.message) {
      await tg(telegramToken, 'sendMessage', {
        chat_id: chatId,
        text: `⛔ Akses ditolak. Bot ini hanya untuk owner.\nChat ID Anda: <code>${chatId}</code>`,
        parse_mode: 'HTML'
      });
    }
    return;
  }

  try {
    if (update.callback_query) {
      const cq = update.callback_query;
      await tg(telegramToken, 'answerCallbackQuery', { callback_query_id: cq.id });
      const text = await resolveAction(cq.data);
      if (text) await sendChunked(telegramToken, chatId, text);
      return;
    }

    const raw = String(update.message?.text || '').trim();
    const cmd = raw.split(/[\s@]/)[0].toLowerCase();
    if (cmd === '/start' || cmd === '/menu' || cmd === '/help') {
      await tg(telegramToken, 'sendMessage', { chat_id: chatId, text: HELP, parse_mode: 'HTML', reply_markup: MAIN_MENU });
    } else if (COMMANDS[cmd]) {
      const text = await resolveAction(COMMANDS[cmd]);
      if (text) await sendChunked(telegramToken, chatId, text);
    } else if (raw) {
      await tg(telegramToken, 'sendMessage', { chat_id: chatId, text: 'Perintah tidak dikenali. Pilih menu di bawah.', reply_markup: MAIN_MENU });
    }
  } catch (e) {
    console.error('[TELEGRAM BOT] handler error:', e);
    await tg(telegramToken, 'sendMessage', { chat_id: chatId, text: '⚠️ Terjadi kesalahan saat mengambil data. Coba lagi.' });
  }
}

// Long polling untuk development/server persisten. (Di Vercel gunakan webhook /api/telegram/webhook)
let pollingStarted = false;
export async function startTelegramPolling() {
  if (pollingStarted) return;
  pollingStarted = true;
  let offset = 0;
  let activeToken = '';

  const loop = async () => {
    for (;;) {
      try {
        const { telegramToken } = await getNotificationConfig();
        if (!telegramToken) {
          await new Promise(r => setTimeout(r, 15000));
          continue;
        }
        if (telegramToken !== activeToken) {
          await tg(telegramToken, 'deleteWebhook', { drop_pending_updates: false });
          await tg(telegramToken, 'setMyCommands', {
            commands: [
              { command: 'menu', description: 'Tampilkan menu owner' },
              { command: 'hari', description: 'Laporan hari ini' },
              { command: 'minggu', description: 'Laporan 7 hari' },
              { command: 'bulan', description: 'Laporan bulan ini' },
              { command: 'pesanan', description: 'Pesanan online aktif' },
              { command: 'openbill', description: 'Open bill aktif' },
              { command: 'terlaris', description: 'Produk terlaris' },
              { command: 'stok', description: 'Status stok' },
              { command: 'restok', description: 'Rekomendasi restok' },
              { command: 'pengeluaran', description: 'Pengeluaran bulan ini' },
              { command: 'transaksi', description: 'Transaksi terakhir' }
            ]
          });
          activeToken = telegramToken;
        }
        const data: any = await tg(telegramToken, 'getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] });
        if (!data.ok) {
          await new Promise(r => setTimeout(r, 5000));
          continue;
        }
        for (const upd of data.result || []) {
          offset = upd.update_id + 1;
          handleTelegramUpdate(upd).catch(e => console.error('[TELEGRAM BOT]', e));
        }
      } catch (e) {
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  };
  loop();
  console.log('[TELEGRAM BOT] Polling owner bot aktif');
}

// Ringkasan harian otomatis (dikirim ke Telegram & Discord pukul 21:00)
export async function sendDailySummary(notify: (text: string, title: string) => Promise<void>) {
  const text = await buildFinancialSummary('today');
  await notify(text, 'Laporan Penjualan Harian');
}

