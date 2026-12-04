import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { notificationService, addSseClient, removeSseClient } from './services/notificationService';
import { handleTelegramUpdate, startTelegramPolling, sendDailySummary } from './services/telegramBotService';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3001;

app.disable('x-powered-by');

const ALLOWED_ORIGINS = [
  'https://soto-mobile.vercel.app',
  'https://soto-admin-gamma.vercel.app',
  ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean) : [])
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true); // Allow same-origin / server-to-server / Postman
    if (
      ALLOWED_ORIGINS.includes(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  }
}));

// Basic Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.use(express.json({ limit: '5mb' }));

// Simple in-memory rate limiter (zero extra dependency)
const createRateLimiter = (maxRequests: number, windowMs: number) => {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: any, res: any, next: any) => {
    const ip = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
    const now = Date.now();
    const entry = hits.get(ip);
    if (!entry || now > entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi beberapa saat.' });
    }
    next();
  };
};

const loginRateLimiter = createRateLimiter(15, 15 * 60 * 1000);       // 15 req / 15 menit
const publicOrderRateLimiter = createRateLimiter(20, 10 * 60 * 1000); // 20 req / 10 menit

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable is required');
}

// Helper for numeric safety
const safeNum = (val: any): number => {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return val;
  const parsed = parseFloat(val.toString());
  return isNaN(parsed) ? 0 : parsed;
};

// Helper: cek apakah orderType adalah Dine-In (Makan di tempat)
const isDineInOrderType = (orderType?: string | null): boolean => {
  if (!orderType) return true;
  const lower = String(orderType).toLowerCase().trim();
  return lower.includes('tempat') || lower.includes('dine');
};

// Helper: resolve costPrice (HPP) snapshot dari database Menu (mendukung varian)
const resolveCostPriceFromMenus = (item: any, menuById: Map<number, any>, menuByName: Map<string, any>): number => {
  let menu: any = null;
  if (item.id_menu) {
    menu = menuById.get(parseInt(item.id_menu));
  }
  const rawName = String(item.name || item.menuName || '').trim();
  if (!menu && rawName) {
    menu = menuByName.get(rawName.toLowerCase());
  }
  if (!menu && rawName.includes('(')) {
    const baseName = rawName.split('(')[0].trim().toLowerCase();
    menu = menuByName.get(baseName);
  }
  if (menu) {
    // Jika item memiliki varian yang punya costPrice sendiri
    if (menu.hasVariants && Array.isArray(menu.variants) && rawName.includes('(')) {
      const variantLabel = rawName.split('(')[1].replace(')', '').trim().toLowerCase();
      const matchedVar = menu.variants.find((v: any) => String(v.name || '').trim().toLowerCase() === variantLabel);
      if (matchedVar && matchedVar.costPrice !== undefined && matchedVar.costPrice !== null && matchedVar.costPrice !== '') {
        return safeNum(matchedVar.costPrice);
      }
    }
    return safeNum(menu.costPrice);
  }
  return safeNum(item.costPrice);
};

// Helper: resolve harga jual resmi dari database Menu (mendukung varian & Dine-In/Takeaway)
const resolvePriceFromMenus = (
  item: any,
  orderType: string | null | undefined,
  menuById: Map<number, any>,
  menuByName: Map<string, any>
): { price: number; matched: boolean } => {
  let menu: any = null;
  if (item.id_menu) {
    menu = menuById.get(parseInt(item.id_menu));
  }
  const rawName = String(item.name || item.menuName || '').trim();
  if (!menu && rawName) {
    menu = menuByName.get(rawName.toLowerCase());
  }
  if (!menu && rawName.includes('(')) {
    const baseName = rawName.split('(')[0].trim().toLowerCase();
    menu = menuByName.get(baseName);
  }
  if (!menu) {
    return { price: Math.max(0, safeNum(item.price)), matched: false };
  }

  const dineIn = isDineInOrderType(orderType);
  if (menu.hasVariants && Array.isArray(menu.variants) && rawName.includes('(')) {
    const variantLabel = rawName.split('(')[1].replace(')', '').trim().toLowerCase();
    const matchedVar = menu.variants.find(
      (v: any) => String(v.name || '').trim().toLowerCase() === variantLabel
    );
    if (matchedVar) {
      const varPrice = dineIn
        ? (matchedVar.priceDineIn ?? matchedVar.price ?? menu.priceDineIn ?? menu.price)
        : (matchedVar.priceTakeaway ?? matchedVar.price ?? menu.priceTakeaway ?? menu.price);
      return { price: Math.max(0, safeNum(varPrice)), matched: true };
    }
  }

  const resolvedPrice = dineIn
    ? (menu.priceDineIn ?? menu.price)
    : (menu.priceTakeaway ?? menu.price);
  return { price: Math.max(0, safeNum(resolvedPrice)), matched: true };
};

// ─── AUTH MIDDLEWARE ──────────────────────────────────────────────────────────
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Token missing' });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: 'Token invalid or expired' });
    req.user = user;
    next();
  });
};

const isAdmin = (req: any, res: any, next: any) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Require Admin Role' });
  }
};

// Helper to get next queue number for today (atomic inside transaction)
async function getNextQueueNo(tx: any) {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const lastTransaction = await tx.transaction.findFirst({
    where: {
      createdAt: {
        gte: startOfDay,
        lte: endOfDay
      },
      queueNo: { not: null }
    },
    orderBy: { queueNo: 'desc' },
    select: { queueNo: true }
  });

  return (lastTransaction?.queueNo || 0) + 1;
}

// Initialize Settings
async function initSettings() {
  const defaultSettings = [
    { key: 'owner_email', value: 'nuraliarfan13@gmail.com' },
    { key: 'owner_whatsapp', value: '+6285772699789' },
    { key: 'telegram_bot_token', value: '' },
    { key: 'telegram_chat_id', value: '' },
    { key: 'discord_webhook_url', value: '' }
  ];

  for (const s of defaultSettings) {
    await prisma.setting.upsert({
      where: { key: s.key },
      update: {},
      create: s
    });
  }
}
initSettings().catch(console.error);

// Health Check
app.get('/', (req, res) => {
  res.send('Soto Bening POS API is running');
});

// ─── REALTIME SSE ENDPOINT ────────────────────────────────────────────────────
// Frontend subscribes here to receive realtime low-stock push notifications
app.get('/api/alerts/stream', (req: any, res: any) => {
  const authHeader = req.headers['authorization'];
  const token = (authHeader && authHeader.split(' ')[1]) || (typeof req.query.token === 'string' ? req.query.token : '');
  if (!token) return res.status(401).json({ error: 'Token missing' });
  try {
    jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(403).json({ error: 'Token invalid or expired' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = `client_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  addSseClient(clientId, res);

  // Keep-alive ping every 30 seconds
  const pingInterval = setInterval(() => {
    res.write(': ping\n\n');
  }, 30000);

  req.on('close', () => {
    clearInterval(pingInterval);
    removeSseClient(clientId);
  });
});

// ─── TELEGRAM SETUP HELPER ───────────────────────────────────────────────────
// Helps resolve the correct Chat ID from Telegram (visit this URL after messaging your bot)
app.get('/api/telegram/get-chat-id', authenticateToken, isAdmin, async (req: any, res: any) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN not set in .env' });

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
    const data: any = await response.json();

    if (!data.ok || data.result.length === 0) {
      return res.json({
        message: 'Belum ada pesan di bot. Kirim pesan /start ke bot Telegram Anda terlebih dahulu.',
        raw: data
      });
    }

    const updates = data.result.map((u: any) => ({
      chat_id: u.message?.chat?.id,
      username: u.message?.chat?.username,
      first_name: u.message?.chat?.first_name,
      text: u.message?.text,
      date: new Date(u.message?.date * 1000).toLocaleString('id-ID')
    }));

    res.json({ message: 'Chat ID ditemukan!', updates });
  } catch (e) {
    res.status(500).json({ error: 'Gagal menghubungi Telegram API', detail: String(e) });
  }
});


// AUTH ENDPOINTS
app.post('/api/auth/login', loginRateLimiter, async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  const user = await prisma.user.findUnique({ where: { username } });

  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ id_user: user.id_user, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id_user: user.id_user, username: user.username, role: user.role } });
});

// SETTINGS ENDPOINTS
app.get('/api/settings', async (req: any, res: any) => {
  try {
    const settings = await prisma.setting.findMany();
    const config: any = {};

    // Check if requester is authenticated as admin
    let isAdminUser = false;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token) {
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        if (decoded && decoded.role === 'admin') {
          isAdminUser = true;
        }
      } catch (_) {}
    }

    const sensitiveKeys = ['telegram_bot_token', 'telegram_chat_id', 'discord_webhook_url'];

    settings.forEach(s => {
      if (!isAdminUser && sensitiveKeys.includes(s.key)) {
        return; // do not expose bot tokens to non-admin
      }
      config[s.key] = s.value;
    });
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

app.post('/api/settings', authenticateToken, isAdmin, async (req: any, res: any) => {
  const { settings } = req.body; // { key: value }
  try {
    for (const [key, value] of Object.entries(settings)) {
      await prisma.setting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) }
      });
    }
    res.json({ message: 'Settings updated' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// CATEGORY ENDPOINTS
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: [
        { order: 'asc' },
        { name: 'asc' }
      ]
    });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

app.put('/api/categories/reorder', authenticateToken, isAdmin, async (req, res) => {
  const { reorders } = req.body; // Array of { id_category: number, order: number }
  if (!Array.isArray(reorders)) return res.status(400).json({ error: 'Invalid data' });

  try {
    await prisma.$transaction(
      reorders.map(item =>
        prisma.category.update({
          where: { id_category: item.id_category },
          data: { order: item.order }
        })
      )
    );
    res.json({ message: 'Categories reordered successfully' });
  } catch (error) {
    console.error('Reorder Error:', error);
    res.status(500).json({ error: 'Failed to reorder categories' });
  }
});

app.post('/api/categories', authenticateToken, isAdmin, async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });
  try {
    const category = await prisma.category.create({ data: { name } });
    res.json(category);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create category' });
  }
});

app.put('/api/settings/:key', authenticateToken, isAdmin, async (req, res) => {
  const { key } = req.params;
  const { value } = req.body;
  try {
    const setting = await prisma.setting.update({
      where: { key },
      data: { value }
    });
    res.json(setting);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update setting' });
  }
});

// MENU ENDPOINTS
// Upload gambar produk terkompresi (WebP): otomatis ke Supabase Storage jika dikonfigurasi, atau fallback inline WebP hemat penyimpanan
app.post('/api/upload/product-image', authenticateToken, async (req: any, res: any) => {
  try {
    const { dataUrl, filename } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Format gambar tidak valid' });
    }

    const match = dataUrl.match(/^data:(image\/(?:webp|jpeg|jpg|png));base64,(.+)$/i);
    if (!match) {
      return res.status(400).json({ error: 'Hanya mendukung format WebP, JPEG, atau PNG' });
    }

    const mimeType = match[1].toLowerCase();
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    const sizeKB = Math.max(1, Math.round(buffer.length / 1024));

    if (buffer.length > 600 * 1024) {
      return res.status(400).json({ error: 'Ukuran gambar setelah kompresi maksimal 600 KB' });
    }

    // Jika Supabase Storage dikonfigurasi di .env, upload langsung ke bucket CDN
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'product-images';

    if (supabaseUrl && supabaseKey) {
      const ext = mimeType.includes('webp') ? 'webp' : mimeType.includes('png') ? 'png' : 'jpg';
      const safeName = String(filename || 'menu')
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .slice(0, 40);
      const objectPath = `products/${Date.now()}-${safeName}.${ext}`;

      const uploadRes = await fetch(
        `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/${bucket}/${objectPath}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${supabaseKey}`,
            apikey: supabaseKey,
            'Content-Type': mimeType,
            'x-upsert': 'true'
          },
          body: buffer
        }
      );

      if (uploadRes.ok) {
        const publicUrl = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${objectPath}`;
        return res.json({ url: publicUrl, storage: 'supabase', sizeKB });
      } else {
        console.warn('[UPLOAD] Supabase Storage fallback ke inline WebP:', await uploadRes.text());
      }
    }

    // Fallback optimal tanpa konfigurasi tambahan: data URL WebP terkompresi (~15-35 KB)
    return res.json({ url: dataUrl, storage: 'compressed-webp', sizeKB });
  } catch (error) {
    console.error('Upload Product Image Error:', error);
    res.status(500).json({ error: 'Gagal memproses upload gambar produk' });
  }
});

app.get('/api/menus', async (req, res) => {
  const menus = await prisma.menu.findMany({ include: { category: true } });
  res.json(menus);
});

app.get('/api/menus/:id_menu/stock-logs', authenticateToken, async (req, res) => {
  const { id_menu } = req.params;
  try {
    const logs = await prisma.stockLog.findMany({
      where: { id_menu: parseInt(id_menu) },
      orderBy: { createdAt: 'desc' }
    });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stock logs' });
  }
});

app.post('/api/menus', authenticateToken, async (req: any, res: any) => {
  const {
    name, id_category, categoryName,
    price, costPrice, priceTakeaway, priceDelivery, priceDineIn,
    trackStock, stock, minStock, image, description,
    hasVariants, variants
  } = req.body;

  try {
    const formattedVariants = variants && Array.isArray(variants)
      ? variants
      : (hasVariants && typeof variants === 'string' ? JSON.parse(variants) : null);

    const newMenu = await prisma.menu.create({
      data: {
        name: name || 'Menu Baru',
        id_category: id_category ? parseInt(id_category) : null,
        categoryName: categoryName || 'Lainnya',
        price: safeNum(price),
        costPrice: safeNum(costPrice),
        priceTakeaway: priceTakeaway ? safeNum(priceTakeaway) : null,
        priceDelivery: priceDelivery ? safeNum(priceDelivery) : null,
        priceDineIn: priceDineIn ? safeNum(priceDineIn) : null,
        trackStock: Boolean(trackStock),
        stock: Math.round(safeNum(stock)),
        minStock: Math.round(safeNum(minStock)),
        image,
        description,
        hasVariants: Boolean(hasVariants),
        variants: formattedVariants
      }
    });

    if (trackStock) {
      await prisma.stockLog.create({
        data: {
          id_menu: newMenu.id_menu,
          type: 'Stok Awal',
          amount: newMenu.stock,
          resultStock: newMenu.stock,
          notes: 'Pembuatan produk baru'
        }
      });

      // Check for low stock immediately on creation
      if (newMenu.stock <= 5) {
        notificationService.sendLowStockAlert(newMenu.id_menu, newMenu.name, newMenu.stock);
      }
      if (newMenu.stock <= 0) {
        notificationService.sendOutOfStockAlert(newMenu.id_menu, newMenu.name, newMenu.stock);
      }
    }

    res.json(newMenu);
  } catch (error) {
    console.error("Create Menu Error:", error);
    res.status(500).json({ error: 'Failed to create menu' });
  }
});

app.put('/api/menus/:id_menu', authenticateToken, async (req: any, res: any) => {
  const { id_menu } = req.params;
  const {
    name, id_category, categoryName,
    price, costPrice, priceTakeaway, priceDelivery, priceDineIn,
    trackStock, stock, minStock, image, description,
    adjustmentType, adjustmentAmount, adjustmentNotes,
    hasVariants, variants
  } = req.body;

  try {
    const idMenuInt = parseInt(id_menu);
    if (isNaN(idMenuInt)) return res.status(400).json({ error: 'Invalid ID' });

    const currentMenu = await prisma.menu.findUnique({ where: { id_menu: idMenuInt } });
    if (!currentMenu) return res.status(404).json({ error: 'Menu not found' });

    const formattedVariants = variants !== undefined
      ? (Array.isArray(variants) ? variants : (typeof variants === 'string' ? JSON.parse(variants) : null))
      : (currentMenu as any).variants;

    const updatedMenu = await prisma.menu.update({
      where: { id_menu: idMenuInt },
      data: {
        name,
        id_category: id_category ? (typeof id_category === 'number' ? id_category : parseInt(id_category)) : null,
        categoryName,
        price: safeNum(price),
        costPrice: costPrice !== undefined ? safeNum(costPrice) : (currentMenu as any).costPrice,
        priceTakeaway: priceTakeaway ? safeNum(priceTakeaway) : null,
        priceDelivery: priceDelivery ? safeNum(priceDelivery) : null,
        priceDineIn: priceDineIn ? safeNum(priceDineIn) : null,
        trackStock: Boolean(trackStock),
        stock: Math.round(safeNum(stock)),
        minStock: Math.round(safeNum(minStock)),
        image,
        description,
        hasVariants: Boolean(hasVariants),
        variants: formattedVariants
      }
    });

    if (trackStock) {
      if (!currentMenu.trackStock) {
        await prisma.stockLog.create({
          data: {
            id_menu: updatedMenu.id_menu,
            type: 'Stok Awal',
            amount: updatedMenu.stock,
            resultStock: updatedMenu.stock,
            notes: 'Pelacakan stok diaktifkan'
          }
        });
      } else if (adjustmentType && adjustmentAmount) {
        const amt = Math.round(safeNum(adjustmentAmount));
        await prisma.stockLog.create({
          data: {
            id_menu: updatedMenu.id_menu,
            type: adjustmentType.replace(' Stok', ''),
            amount: amt,
            resultStock: updatedMenu.stock,
            notes: adjustmentNotes || 'Penyesuaian manual di mode edit'
          }
        });

        // Trigger restock alert if it is a positive adjustment
        if (adjustmentType === 'Penambahan Stok' && amt > 0) {
          notificationService.sendRestockAlert(
            updatedMenu.id_menu,
            updatedMenu.name,
            amt,
            updatedMenu.stock,
            adjustmentNotes || 'Penyesuaian manual di mode edit'
          ).catch(err => console.error('Restock alert error:', err));
        }
      }

      // Check for low/out of stock alert
      const limit = updatedMenu.minStock > 0 ? updatedMenu.minStock : 5;
      if (updatedMenu.stock <= 0) {
        notificationService.sendOutOfStockAlert(updatedMenu.id_menu, updatedMenu.name, updatedMenu.stock);
      } else if (updatedMenu.stock <= limit) {
        notificationService.sendLowStockAlert(updatedMenu.id_menu, updatedMenu.name, updatedMenu.stock);
      }
    }

    res.json(updatedMenu);
  } catch (error) {
    console.error("Update Menu Error:", error);
    res.status(500).json({ error: 'Failed to update menu' });
  }
});

app.delete('/api/menus/:id_menu', authenticateToken, isAdmin, async (req: any, res: any) => {
  const { id_menu } = req.params;
  try {
    const idInt = parseInt(id_menu);
    await prisma.stockLog.deleteMany({ where: { id_menu: idInt } });
    await prisma.stockAlert.deleteMany({ where: { id_menu: idInt } });
    await prisma.menu.delete({ where: { id_menu: idInt } });
    res.json({ message: 'Menu and logs deleted successfully' });
  } catch (error) {
    console.error("Delete Menu Error:", error);
    res.status(500).json({ error: 'Failed to delete menu' });
  }
});

// ─── OFFLINE SYNC IDEMPOTENCY & CONFLICT HELPERS ──────────────────────────────
const offlineIdempotencyCache = new Map<string, { id_transaction: number; expiresAt: number }>();

function getIdempotentRecord(clientOfflineId?: string): number | null {
  if (!clientOfflineId || typeof clientOfflineId !== 'string') return null;
  const now = Date.now();
  // Prune expired entries occasionally
  if (offlineIdempotencyCache.size > 500) {
    for (const [k, v] of offlineIdempotencyCache.entries()) {
      if (v.expiresAt < now) offlineIdempotencyCache.delete(k);
    }
  }
  const hit = offlineIdempotencyCache.get(clientOfflineId);
  if (hit && hit.expiresAt >= now) return hit.id_transaction;
  return null;
}

function setIdempotentRecord(clientOfflineId: string | undefined, id_transaction: number) {
  if (!clientOfflineId || typeof clientOfflineId !== 'string') return;
  offlineIdempotencyCache.set(clientOfflineId, {
    id_transaction,
    expiresAt: Date.now() + 1000 * 60 * 60 * 24 // 24 hours
  });
}

function computeServerBillSignature(bill: any): string {
  if (!bill) return '';
  const items = Array.isArray(bill.items) ? bill.items : [];
  const normalized = items
    .map((i: any) => ({
      name: String(i.menuName || i.name || '').trim().toLowerCase(),
      qty: Math.round(Number(i.quantity || 0)),
      price: Math.round(Number(i.price || 0)),
      notes: String(i.notes || '').trim(),
    }))
    .sort((a: any, b: any) => a.name.localeCompare(b.name) || a.price - b.price);

  const total = Math.round(Number(bill.totalAmount || 0));
  const customer = String(bill.customerName || '').trim().toLowerCase();
  return JSON.stringify({ customer, total, items: normalized });
}

function mergeOpenBillItems(serverItems: any[], clientItems: any[]) {
  const merged = new Map<string, any>();
  for (const s of serverItems) {
    const key = `${String(s.menuName || s.name || '').trim().toLowerCase()}|${Math.round(safeNum(s.price))}|${String(s.notes || '').trim().toLowerCase()}`;
    const prev = merged.get(key);
    if (prev) {
      prev.quantity += Math.round(safeNum(s.quantity));
    } else {
      merged.set(key, {
        name: s.menuName || s.name,
        quantity: Math.round(safeNum(s.quantity)),
        price: safeNum(s.price),
        notes: s.notes || null,
        id_menu: s.id_menu || undefined,
      });
    }
  }
  for (const c of clientItems) {
    const key = `${String(c.menuName || c.name || '').trim().toLowerCase()}|${Math.round(safeNum(c.price))}|${String(c.notes || '').trim().toLowerCase()}`;
    const prev = merged.get(key);
    const clientQty = Math.round(safeNum(c.quantity));
    if (prev) {
      // Take the higher quantity so additions made offline are preserved without duplicating existing items
      prev.quantity = Math.max(prev.quantity, clientQty);
    } else {
      merged.set(key, {
        name: c.menuName || c.name,
        quantity: clientQty,
        price: safeNum(c.price),
        notes: c.notes || null,
        id_menu: c.id_menu || undefined,
      });
    }
  }
  return Array.from(merged.values());
}

// TRANSACTIONS ENDPOINTS
app.post('/api/transactions', authenticateToken, async (req: any, res: any) => {
  const { orderType, paymentType, items, cashierName, notes, customerName, clientOfflineId } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Items required' });
  }
  for (const item of items) {
    const qty = Math.round(safeNum(item.quantity));
    if (qty <= 0) {
      return res.status(400).json({ error: 'Item quantity must be greater than 0' });
    }
    if (safeNum(item.price) < 0) {
      return res.status(400).json({ error: 'Item price cannot be negative' });
    }
  }

  try {
    // Idempotency check for offline/background sync retries
    const existingTxId = getIdempotentRecord(clientOfflineId);
    if (existingTxId) {
      const existingTx = await prisma.transaction.findUnique({
        where: { id_transaction: existingTxId },
        include: { items: true }
      });
      if (existingTx) {
        return res.json(existingTx);
      }
    }

    let alertsToSend: any[] = [];
    
    const allMenus = await prisma.menu.findMany();
    const menuById = new Map<number, any>(allMenus.map(m => [m.id_menu, m]));
    const menuByName = new Map<string, any>(allMenus.map(m => [m.name.trim().toLowerCase(), m]));

    const resolvedItems = items.map((item: any) => {
      const { price } = resolvePriceFromMenus(item, orderType, menuById, menuByName);
      const quantity = Math.round(safeNum(item.quantity));
      return {
        menuName: item.name || item.menuName,
        quantity,
        price,
        costPrice: resolveCostPriceFromMenus(item, menuById, menuByName),
        notes: item.notes || null,
        id_menu: item.id_menu ? parseInt(item.id_menu) : undefined
      };
    });
    const computedTotalAmount = resolvedItems.reduce((sum: number, it: any) => sum + (it.price * it.quantity), 0);

    const transaction = await prisma.$transaction(async (tx) => {
      const queueNo = await getNextQueueNo(tx);

      const trans = await tx.transaction.create({
        data: {
          orderType: orderType || 'dine-in',
          paymentType: paymentType || 'cash',
          totalAmount: computedTotalAmount,
          cashierName: req.user?.username || cashierName || 'Kasir',
          customerName: customerName || 'Umum / Guest',
          notes: notes || '',
          queueNo,
          items: {
            create: resolvedItems
          }
        },
        include: { items: true }
      });

      // Gunakan format manual agar kompatibel di semua environment (Vercel Linux tidak selalu punya locale id-ID)
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yy = String(now.getFullYear()).slice(-2);
      const orderNo = `TRX-${dd}${mm}${yy}${trans.id_transaction}`;

      const updatedTrans = await tx.transaction.update({
        where: { id_transaction: trans.id_transaction },
        data: { orderNo },
        include: { items: true }
      });

      // Kumpulkan data stok yang perlu di-update di dalam transaksi
      // JANGAN panggil notifikasi di sini — notifikasi (HTTP ke Telegram/Discord)
      // dapat menyebabkan transaksi timeout ("Transaction already closed")
      for (const item of items) {
        let menu = null;
        if (item.id_menu) {
          menu = await tx.menu.findUnique({ where: { id_menu: parseInt(item.id_menu) } });
        }
        if (!menu) {
          menu = await tx.menu.findFirst({
            where: { name: item.name || item.menuName }
          });
        }

        if (menu && menu.trackStock) {
          const qty = Math.round(safeNum(item.quantity));

          const updatedMenu = await tx.menu.update({
            where: { id_menu: menu.id_menu },
            data: { stock: { decrement: qty } }
          });
          const newStock = updatedMenu.stock;

          await tx.stockLog.create({
            data: {
              id_menu: menu.id_menu,
              type: 'Penjualan',
              amount: qty,
              resultStock: newStock,
              notes: `Penjualan #${orderNo}`
            }
          });

          // Collect alerts to send after transaction commits
          const limit = menu.minStock > 0 ? menu.minStock : 5;
          if (newStock <= 0) {
            alertsToSend.push({ id_menu: menu.id_menu, name: menu.name, stock: newStock, type: 'out' });
          } else if (newStock <= limit) {
            alertsToSend.push({ id_menu: menu.id_menu, name: menu.name, stock: newStock, type: 'low' });
          }
        }
      }

      return updatedTrans;
    }, {
      maxWait: 10000, // 10 seconds max wait to connect to Prisma
      timeout: 20000  // 20 seconds timeout for the transaction
    });

    // ✅ Execute notifications before sending response to ensure Vercel doesn't freeze the process
    if (alertsToSend.length > 0) {
      await Promise.allSettled(alertsToSend.map(alert => {
        if (alert.type === 'out') {
          return notificationService.sendOutOfStockAlert(alert.id_menu, alert.name, alert.stock);
        } else {
          return notificationService.sendLowStockAlert(alert.id_menu, alert.name, alert.stock);
        }
      }));
    }

    // Notifikasi penjualan ke Telegram & Discord
    await notificationService.sendSaleAlert({
      orderNo: transaction.orderNo,
      customerName: transaction.customerName,
      paymentType: transaction.paymentType,
      orderType: transaction.orderType,
      totalAmount: transaction.totalAmount,
      queueNo: transaction.queueNo,
      items: transaction.items
    });

    setIdempotentRecord(clientOfflineId, transaction.id_transaction);
    res.json(transaction);

  } catch (error: any) {
    console.error("Transaction Error:", error);
    res.status(500).json({ error: error.message || 'Failed to create transaction' });
  }
});

app.get('/api/transactions', authenticateToken, async (req, res) => {
  const trans = await prisma.transaction.findMany({
    include: { items: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json(trans);
});

app.post('/api/transactions/:id/refund', authenticateToken, async (req: any, res: any) => {
  const { id } = req.params;
  try {
    const idInt = parseInt(id);
    const transaction = await prisma.transaction.findUnique({
      where: { id_transaction: idInt },
      include: { items: true }
    });

    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    if (transaction.status === 'refund') return res.status(400).json({ error: 'Already refunded' });

    const alertsToSend: any[] = [];

    await prisma.$transaction(async (tx) => {
      // 1. Update status
      await tx.transaction.update({
        where: { id_transaction: idInt },
        data: { status: 'refund' }
      });

      // 2. Return stock
      for (const item of transaction.items) {
        let menu = null;
        if (item.id_menu) {
          menu = await tx.menu.findUnique({ where: { id_menu: item.id_menu } });
        }
        if (!menu) {
          menu = await tx.menu.findFirst({
            where: { name: item.menuName }
          });
        }
        if (!menu && item.menuName.includes('(')) {
          const baseName = item.menuName.split('(')[0].trim();
          menu = await tx.menu.findFirst({
            where: { name: baseName }
          });
        }

        if (menu) {
          if (menu.trackStock) {
            const updatedMenu = await tx.menu.update({
              where: { id_menu: menu.id_menu },
              data: { stock: { increment: item.quantity } }
            });
            const newStock = updatedMenu.stock;

            await tx.stockLog.create({
              data: {
                id_menu: menu.id_menu,
                type: 'Penambahan',
                amount: item.quantity,
                resultStock: newStock,
                notes: `Refund #${transaction.orderNo}`
              }
            });

            // Collect restock alert to be sent post-transaction
            alertsToSend.push({
              id_menu: menu.id_menu,
              name: menu.name,
              addedAmount: item.quantity,
              newStock
            });
          }

          // Return variant stock if menu has variants
          if (menu.hasVariants && menu.variants && Array.isArray(menu.variants)) {
            let variantName: string | null = null;
            if (item.menuName.includes('(')) {
              variantName = item.menuName.split('(')[1].replace(')', '').trim();
            }
            if (variantName) {
              const updatedVariants = (menu.variants as any[]).map((v: any) => {
                if (v.name === variantName && v.stock !== null && v.stock !== undefined && v.stock !== '') {
                  return { ...v, stock: Number(v.stock) + item.quantity };
                }
                return v;
              });
              await tx.menu.update({
                where: { id_menu: menu.id_menu },
                data: { variants: updatedVariants }
              });
            }
          }
        }
      }
    });

    // Send restock alerts after transaction commit
    if (alertsToSend.length > 0) {
      await Promise.allSettled(alertsToSend.map(alert => 
        notificationService.sendRestockAlert(alert.id_menu, alert.name, alert.addedAmount, alert.newStock, `Refund #${transaction.orderNo}`)
      ));
    }

    res.json({ message: 'Refund successful' });
  } catch (error) {
    console.error("Refund Error:", error);
    res.status(500).json({ error: 'Failed to process refund' });
  }
});

// REPORTS & SMART ANALYTICS ENDPOINTS
app.get('/api/reports/sales', authenticateToken, isAdmin, async (req, res) => {
  const transactions = await prisma.transaction.findMany({
    where: {
      status: { notIn: ['refund', 'cancelled', 'open', 'pending'] }
    },
    include: { items: true }
  });
  const totalSales = transactions.reduce((sum, t) => sum + t.totalAmount, 0);
  const totalCogs = transactions.reduce(
    (sum, t) => sum + t.items.reduce((s, it: any) => s + safeNum(it.costPrice) * it.quantity, 0),
    0
  );
  const grossProfit = totalSales - totalCogs;
  res.json({ totalTransactions: transactions.length, totalSales, totalCogs, grossProfit });
});

// Laporan Keuangan Lengkap (Penjualan, HPP/Modal, Laba Kotor, Pengeluaran, Laba Bersih) dengan Filter Tanggal
app.get('/api/reports/financial', authenticateToken, isAdmin, async (req: any, res: any) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(`${startDate}T00:00:00`);
    if (endDate) dateFilter.lte = new Date(`${endDate}T23:59:59.999`);

    const [transactions, expenses, menus] = await Promise.all([
      prisma.transaction.findMany({
        where: Object.keys(dateFilter).length ? { createdAt: dateFilter } : undefined,
        include: { items: true }
      }),
      prisma.expense.findMany({
        where: Object.keys(dateFilter).length ? { date: dateFilter } : undefined
      }),
      prisma.menu.findMany()
    ]);

    const menuById = new Map<number, any>(menus.map(m => [m.id_menu, m]));
    const menuByName = new Map<string, any>(menus.map(m => [m.name.trim().toLowerCase(), m]));

    const paidTransactions = transactions.filter(
      t => !['refund', 'cancelled', 'open', 'pending'].includes(t.status)
    );
    const refundTransactions = transactions.filter(t => t.status === 'refund');

    const grossSales = paidTransactions.reduce((sum, t) => sum + safeNum(t.totalAmount), 0);
    const totalCogs = paidTransactions.reduce((sum, t) => {
      return sum + (t.items || []).reduce((itemSum, it: any) => {
        const unitCost = safeNum(it.costPrice) > 0
          ? safeNum(it.costPrice)
          : resolveCostPriceFromMenus(it, menuById, menuByName);
        return itemSum + unitCost * (it.quantity || 0);
      }, 0);
    }, 0);

    const grossProfit = grossSales - totalCogs;
    const grossMarginPct = grossSales > 0 ? Number(((grossProfit / grossSales) * 100).toFixed(1)) : 0;
    const totalExpenses = expenses.reduce((sum, e) => sum + safeNum(e.amount), 0);
    const netProfit = grossProfit - totalExpenses;
    const totalRefundAmount = refundTransactions.reduce((sum, t) => sum + safeNum(t.totalAmount), 0);

    res.json({
      totalTransactions: paidTransactions.length,
      refundCount: refundTransactions.length,
      totalRefundAmount,
      grossSales,
      totalCogs,
      grossProfit,
      grossMarginPct,
      totalExpenses,
      netProfit
    });
  } catch (error) {
    console.error('Financial Report Error:', error);
    res.status(500).json({ error: 'Gagal memuat laporan keuangan' });
  }
});

// Smart Analytics: Rekomendasi Restok Otomatis & Ringkasan Performa Menu
app.get('/api/analytics/insights', authenticateToken, isAdmin, async (req: any, res: any) => {
  try {
    const daysWindow = Math.max(1, Math.min(90, parseInt(String(req.query.days || '7')) || 7));
    const now = new Date();
    const startWindow = new Date(now);
    startWindow.setDate(now.getDate() - daysWindow);
    startWindow.setHours(0, 0, 0, 0);

    const [menus, recentTransactions] = await Promise.all([
      prisma.menu.findMany(),
      prisma.transaction.findMany({
        where: {
          createdAt: { gte: startWindow },
          status: { notIn: ['refund', 'cancelled', 'open', 'pending'] }
        },
        include: { items: true }
      })
    ]);

    const menuById = new Map<number, any>(menus.map(m => [m.id_menu, m]));
    const menuByName = new Map<string, any>(menus.map(m => [m.name.trim().toLowerCase(), m]));

    // Agregasi penjualan per menu dalam window hari terakhir
    const salesByMenuId = new Map<number, { qty: number; revenue: number; cogs: number; name: string }>();
    const salesByName = new Map<string, { qty: number; revenue: number; cogs: number }>();

    for (const trx of recentTransactions) {
      for (const item of trx.items || []) {
        const qty = item.quantity || 0;
        const rev = safeNum(item.price) * qty;
        const unitCost = safeNum((item as any).costPrice) > 0
          ? safeNum((item as any).costPrice)
          : resolveCostPriceFromMenus(item, menuById, menuByName);
        const cogs = unitCost * qty;

        const nameKey = item.menuName || 'Lainnya';
        const curName = salesByName.get(nameKey) || { qty: 0, revenue: 0, cogs: 0 };
        curName.qty += qty;
        curName.revenue += rev;
        curName.cogs += cogs;
        salesByName.set(nameKey, curName);

        let matchedMenuId = item.id_menu || null;
        if (!matchedMenuId) {
          const baseName = nameKey.includes('(') ? nameKey.split('(')[0].trim().toLowerCase() : nameKey.trim().toLowerCase();
          const m = menuByName.get(baseName);
          if (m) matchedMenuId = m.id_menu;
        }
        if (matchedMenuId) {
          const m = menuById.get(matchedMenuId);
          const cur = salesByMenuId.get(matchedMenuId) || { qty: 0, revenue: 0, cogs: 0, name: m?.name || nameKey };
          cur.qty += qty;
          cur.revenue += rev;
          cur.cogs += cogs;
          salesByMenuId.set(matchedMenuId, cur);
        }
      }
    }

    // Hitung jumlah hari aktif berjualan (distinct tanggal transaksi) dalam periode agar rata-rata harian faktual
    const activeDates = new Set(
      recentTransactions.map(t => new Date(t.createdAt).toISOString().slice(0, 10))
    );
    const activeSalesDays = Math.max(1, activeDates.size);

    // Rekomendasi Restok Otomatis (berdasarkan data aktual penjualan & batas minimum stok)
    const restockRecommendations = menus
      .filter(m => m.trackStock)
      .map(m => {
        const stats = salesByMenuId.get(m.id_menu) || { qty: 0, revenue: 0, cogs: 0, name: m.name };
        const soldQty = stats.qty; // Total porsi aktual terjual
        const avgDailySales = soldQty > 0 ? Math.max(1, Math.round(soldQty / activeSalesDays)) : 0;
        const minThreshold = m.minStock > 0 ? m.minStock : 5;
        const daysUntilStockout = m.stock <= 0
          ? 0
          : (avgDailySales > 0 ? Math.max(1, Math.round(m.stock / avgDailySales)) : null);

        // Target stok operasional kuliner = kebutuhan 3 hari aktif (atau minimal 2x batas minimum)
        const targetStock = Math.max(minThreshold * 2, avgDailySales * 3);

        let urgency: 'kritis' | 'perhatian' | 'aman' = 'aman';
        let suggestedRestock = 0;
        let reason = '';

        if (m.stock <= 0) {
          urgency = 'kritis';
          suggestedRestock = targetStock;
          reason = `Stok habis (${m.stock} porsi). Perlu restok ${suggestedRestock} porsi untuk operasional.`;
        } else if (m.stock <= minThreshold || (daysUntilStockout !== null && daysUntilStockout <= 1)) {
          urgency = 'kritis';
          suggestedRestock = Math.max(minThreshold, targetStock - m.stock);
          reason = `Stok (${m.stock}) menyentuh batas minimum (${minThreshold} porsi).`;
        } else if (m.stock <= minThreshold + 3 || (daysUntilStockout !== null && daysUntilStockout <= 3)) {
          urgency = 'perhatian';
          suggestedRestock = Math.max(minThreshold, targetStock - m.stock);
          reason = `Stok cukup untuk ~${daysUntilStockout} hari (${avgDailySales} porsi/hari).`;
        } else {
          urgency = 'aman';
          suggestedRestock = 0;
          reason = soldQty > 0
            ? `Terjual ${soldQty} porsi dalam ${activeSalesDays} hari aktif. Stok aman.`
            : `Belum ada penjualan pada periode ini. Stok tersedia ${m.stock} porsi.`;
        }

        return {
          id_menu: m.id_menu,
          name: m.name,
          categoryName: m.categoryName,
          currentStock: m.stock,
          minStock: minThreshold,
          soldLastPeriod: soldQty,
          activeSalesDays,
          avgDailySales,
          daysUntilStockout,
          suggestedRestock,
          urgency,
          reason
        };
      })
      .sort((a, b) => {
        const order = { kritis: 0, perhatian: 1, aman: 2 };
        if (order[a.urgency] !== order[b.urgency]) return order[a.urgency] - order[b.urgency];
        return b.avgDailySales - a.avgDailySales;
      });

    // Ringkasan Produk Terlaris & Margin Tertinggi
    const productPerformance = Array.from(salesByName.entries())
      .map(([name, d]) => ({
        name,
        qty: d.qty,
        revenue: d.revenue,
        cogs: d.cogs,
        grossProfit: d.revenue - d.cogs,
        marginPct: d.revenue > 0 ? Number((((d.revenue - d.cogs) / d.revenue) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.qty - a.qty);

    const topSelling = productPerformance.slice(0, 5);
    const topProfit = [...productPerformance].sort((a, b) => b.grossProfit - a.grossProfit).slice(0, 5);

    // Insight Cerdas Otomatis (Ringkasan Eksekutif UMKM)
    const summaryInsights: string[] = [];
    const criticalItems = restockRecommendations.filter(r => r.urgency === 'kritis');
    const warningItems = restockRecommendations.filter(r => r.urgency === 'perhatian');

    if (criticalItems.length > 0) {
      summaryInsights.push(
        `Perlu restok segera pada ${criticalItems.length} menu (${criticalItems.slice(0, 3).map(c => c.name).join(', ')}) karena stok kritis/habis.`
      );
    } else if (warningItems.length > 0) {
      summaryInsights.push(
        `${warningItems.length} menu diperkirakan menipis dalam 3–5 hari ke depan. Siapkan pengadaan bahan baku.`
      );
    } else {
      summaryInsights.push('Seluruh menu terlacak memiliki stok dalam kondisi aman untuk operasional harian.');
    }

    if (topSelling.length > 0) {
      summaryInsights.push(
        `Menu terlaris ${daysWindow} hari terakhir adalah "${topSelling[0].name}" (${topSelling[0].qty} porsi terjual, omzet Rp ${topSelling[0].revenue.toLocaleString('id-ID')}).`
      );
    }

    if (topProfit.length > 0 && topProfit[0].grossProfit > 0) {
      summaryInsights.push(
        `Penyumbang Laba Kotor tertinggi adalah "${topProfit[0].name}" dengan estimasi laba Rp ${topProfit[0].grossProfit.toLocaleString('id-ID')} (margin ${topProfit[0].marginPct}%).`
      );
    }

    const menusMissingCost = menus.filter(m => safeNum((m as any).costPrice) <= 0).length;
    if (menusMissingCost > 0) {
      summaryInsights.push(
        `Terdapat ${menusMissingCost} menu yang belum diisi Harga Modal (HPP). Lengkapi HPP di halaman Kelola Menu agar perhitungan Laba Kotor & Laba Bersih akurat.`
      );
    }

    res.json({
      daysWindow,
      restockRecommendations,
      topSelling,
      topProfit,
      summaryInsights
    });
  } catch (error) {
    console.error('Smart Analytics Error:', error);
    res.status(500).json({ error: 'Gagal memuat analitik cerdas' });
  }
});

// ─── CUSTOMER ENDPOINTS ───────────────────────────────────────────────────────
// Public customer register/upsert for Self-Order CRM (Write-only, protecting customer privacy)
app.post('/api/public/customers', publicOrderRateLimiter, async (req, res) => {
  const { name, phone, email, address, notes } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Nama pelanggan wajib diisi' });
  try {
    const trimmedPhone = phone ? String(phone).trim() : null;
    if (trimmedPhone) {
      const existing = await prisma.customer.findFirst({ where: { phone: trimmedPhone } });
      if (existing) {
        const updated = await prisma.customer.update({
          where: { id_customer: existing.id_customer },
          data: {
            name: name.trim(),
            email: email ? String(email).trim() : existing.email,
            address: address ? String(address).trim() : existing.address,
            notes: notes ? String(notes).trim() : existing.notes
          }
        });
        return res.json(updated);
      }
    }
    const customer = await prisma.customer.create({
      data: {
        name: name.trim(),
        phone: trimmedPhone || null,
        email: email ? String(email).trim() : null,
        address: address ? String(address).trim() : null,
        notes: notes ? String(notes).trim() : 'Member Self-Order QR'
      }
    });
    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: 'Gagal mendaftarkan data pelanggan ke CRM' });
  }
});

app.get('/api/customers', authenticateToken, async (req, res) => {
  try {
    const customers = await prisma.customer.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(customers);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

app.post('/api/customers', authenticateToken, async (req, res) => {
  const { name, phone, email, address, notes } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });
  try {
    const customer = await prisma.customer.create({
      data: { name, phone, email, address, notes }
    });
    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

app.put('/api/customers/:id', authenticateToken, async (req: any, res: any) => {
  const { id } = req.params;
  const { name, phone, email, address, notes } = req.body;
  try {
    const customer = await prisma.customer.update({
      where: { id_customer: parseInt(id) },
      data: { name, phone, email, address, notes }
    });
    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

app.delete('/api/customers/:id', authenticateToken, isAdmin, async (req: any, res: any) => {
  const { id } = req.params;
  try {
    await prisma.customer.delete({ where: { id_customer: parseInt(id) } });
    res.json({ message: 'Customer deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

// ─── ONLINE ORDER ENDPOINTS (Contactless) ─────────────────────────────────────
// Public: customer places order via link
app.post('/api/online-order', publicOrderRateLimiter, async (req, res) => {
  const { customerName, customerPhone, customerEmail, customerAddress, orderType, orderNotes, items } = req.body;
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'Items required' });

  try {
    // Fetch existing menus to avoid foreign key violations (P2003), enforce server-side prices, and snapshot HPP (costPrice)
    const existingMenuRecords = await prisma.menu.findMany();
    const validMenuIds = new Set(existingMenuRecords.map(m => m.id_menu));
    const menuById = new Map<number, any>(existingMenuRecords.map(m => [m.id_menu, m]));
    const menuByName = new Map<string, any>(existingMenuRecords.map(m => [m.name.trim().toLowerCase(), m]));

    const resolvedItems: any[] = [];
    for (const item of items) {
      const quantity = Math.round(safeNum(item.quantity));
      if (quantity <= 0) {
        return res.status(400).json({ error: 'Jumlah item harus lebih dari 0' });
      }
      const { price, matched } = resolvePriceFromMenus(item, orderType || 'Makan di tempat', menuById, menuByName);
      if (!matched) {
        return res.status(400).json({ error: `Menu tidak ditemukan: ${item.name || item.menuName || '-'}` });
      }
      resolvedItems.push({
        menuName: item.name,
        quantity,
        price,
        costPrice: resolveCostPriceFromMenus(item, menuById, menuByName),
        notes: item.notes || null,
        id_menu: (item.id_menu && validMenuIds.has(parseInt(item.id_menu))) ? parseInt(item.id_menu) : undefined
      });
    }
    const totalAmount = resolvedItems.reduce((sum: number, i: any) => sum + (i.price * i.quantity), 0);

    // Save customer data (non-blocking) - Upsert logic to prevent duplication
    if (customerName) {
      (async () => {
        try {
          if (customerPhone && customerPhone !== '-') {
            const existing = await prisma.customer.findFirst({ where: { phone: customerPhone } });
            if (existing) {
              await prisma.customer.update({
                where: { id_customer: existing.id_customer },
                data: { name: customerName, email: customerEmail || existing.email, address: customerAddress || existing.address }
              });
              return;
            }
          }
          await prisma.customer.create({
            data: { name: customerName, phone: (customerPhone && customerPhone !== '-') ? customerPhone : null, email: customerEmail || null, address: customerAddress || null, notes: 'Dari Toko Online' }
          });
        } catch (e) {}
      })();
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const queueNo = await getNextQueueNo(tx);
      const trans = await tx.transaction.create({
        data: {
          orderType: orderType || 'Makan di tempat',
          paymentType: 'pending',
          totalAmount,
          cashierName: '-',
          customerName: customerName || 'Pelanggan Online',
          status: 'pending',
          notes: orderNotes || '',
          queueNo,
          items: {
            create: resolvedItems
          }
        } as any,
        include: { items: true }
      });

      const dateFrag = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' }).replace(/\//g, '');
      const orderNo = `ONL-${dateFrag}${trans.id_transaction}`;

      return await tx.transaction.update({
        where: { id_transaction: trans.id_transaction },
        data: { orderNo },
        include: { items: true }
      });
    });

    // Trigger Notification for New Online Order
    notificationService.sendNewOnlineOrderAlert(
      transaction.orderNo || '',
      customerName || 'Pelanggan Online',
      totalAmount,
      items
    );

    res.json(transaction);
  } catch (error) {
    console.error("Online Order Error:", error);
    res.status(500).json({ error: 'Failed to create online order' });
  }
});

// Cashier: get pending online orders (FIFO: yang duluan masuk muncul di atas)
app.get('/api/online-orders/pending', authenticateToken, async (req, res) => {
  try {
    const orders = await prisma.transaction.findMany({
      where: { orderNo: { startsWith: 'ONL-' }, status: { in: ['pending', 'confirmed'] } },
      include: { items: true },
      orderBy: { createdAt: 'asc' }
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch pending orders' });
  }
});

// Cashier: update order status
app.put('/api/transactions/:id/status', authenticateToken, async (req: any, res: any) => {
  const { id } = req.params;
  const { status, paymentType } = req.body;
  try {
    const idInt = parseInt(id);
    const existing = await prisma.transaction.findUnique({
      where: { id_transaction: idInt },
      include: { items: true }
    });
    if (!existing) return res.status(404).json({ error: 'Transaction not found' });

    const data: any = { status };
    if (paymentType) data.paymentType = paymentType;
    
    // Set cashier name if it's currently empty/placeholder (common for online orders)
    if (req.user && req.user.username) {
      data.cashierName = req.user.username;
    }

    const updated = await prisma.transaction.update({
      where: { id_transaction: idInt },
      data,
      include: { items: true }
    });

    // Kurangi stok tepat 1x saat pembayaran dikonfirmasi (dari 'pending' -> 'confirmed' [Dimasak] atau langsung 'completed' [Siap Saji])
    const shouldDeductStock =
      existing.status === 'pending' && (status === 'confirmed' || status === 'completed');

    if (shouldDeductStock) {
      for (const item of updated.items) {
        let menu = null;
        if (item.id_menu) {
          menu = await prisma.menu.findUnique({ where: { id_menu: item.id_menu } });
        }
        if (!menu) {
          menu = await prisma.menu.findFirst({ where: { name: item.menuName } });
        }
        if (menu && menu.trackStock) {
          const updatedMenu = await prisma.menu.update({ where: { id_menu: menu.id_menu }, data: { stock: { decrement: item.quantity } } });
          const newStock = updatedMenu.stock;
          await prisma.stockLog.create({
            data: {
              id_menu: menu.id_menu,
              type: 'Penjualan',
              amount: item.quantity,
              resultStock: newStock,
              notes: `Pesanan Online #${updated.orderNo}`
            }
          });
          const limit = menu.minStock > 0 ? menu.minStock : 5;
          if (newStock <= 0) {
            notificationService.sendOutOfStockAlert(menu.id_menu, menu.name, newStock).catch(e => {});
          } else if (newStock <= limit) {
            notificationService.sendLowStockAlert(menu.id_menu, menu.name, newStock).catch(e => {});
          }
        }
      }
    }

    if (shouldDeductStock) {
      await notificationService.sendSaleAlert({
        orderNo: updated.orderNo,
        customerName: updated.customerName,
        paymentType: updated.paymentType,
        orderType: updated.orderType,
        totalAmount: updated.totalAmount,
        queueNo: updated.queueNo,
        items: updated.items
      });
    }

    res.json(updated);
  } catch (error) {
    console.error("Status Update Error:", error);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// Public: check order status
app.get('/api/online-order/:orderNo', async (req, res) => {
  try {
    const order = await prisma.transaction.findUnique({
      where: { orderNo: req.params.orderNo },
      include: { items: true }
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

// ─── OPEN BILL ENDPOINTS (BAYAR NANTI) ────────────────────────────────────────
// 1. Get all active open bills
app.get('/api/open-bills', authenticateToken, async (req, res) => {
  try {
    const bills = await prisma.transaction.findMany({
      where: { status: 'open' },
      include: { items: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(bills);
  } catch (error) {
    console.error('Failed to fetch open bills:', error);
    res.status(500).json({ error: 'Gagal memuat daftar open bill' });
  }
});

// 2. Create new open bill (Khusus Dine-In / Makan di tempat sesuai aturan bisnis)
app.post('/api/open-bills', authenticateToken, async (req: any, res: any) => {
  const { orderType, totalAmount, items, cashierName, notes, customerName, clientOfflineId } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Item pesanan tidak boleh kosong' });
  }
  if (!isDineInOrderType(orderType)) {
    return res.status(400).json({
      error: 'Fitur Open Bill hanya berlaku untuk pelanggan Makan di Tempat (Dine-In). Pelanggan Take Away wajib bayar di muka.'
    });
  }

  try {
    const existingBillId = getIdempotentRecord(clientOfflineId);
    if (existingBillId) {
      const existingBill = await prisma.transaction.findUnique({
        where: { id_transaction: existingBillId },
        include: { items: true }
      });
      if (existingBill) return res.json(existingBill);
    }
    const allMenus = await prisma.menu.findMany();
    const menuById = new Map<number, any>(allMenus.map(m => [m.id_menu, m]));
    const menuByName = new Map<string, any>(allMenus.map(m => [m.name.trim().toLowerCase(), m]));

    const transaction = await prisma.$transaction(async (tx) => {
      const queueNo = await getNextQueueNo(tx);

      const trans = await tx.transaction.create({
        data: {
          orderType: 'Makan di tempat',
          paymentType: 'OPEN_BILL',
          totalAmount: safeNum(totalAmount),
          cashierName: cashierName || (req.user?.username || 'Kasir'),
          customerName: customerName || 'Umum / Guest',
          status: 'open',
          notes: notes || '',
          queueNo,
          items: {
            create: items.map((item: any) => ({
              menuName: item.name || item.menuName,
              quantity: Math.round(safeNum(item.quantity)),
              price: safeNum(item.price),
              costPrice: resolveCostPriceFromMenus(item, menuById, menuByName),
              notes: item.notes || null,
              id_menu: item.id_menu ? parseInt(item.id_menu) : undefined
            }))
          }
        },
        include: { items: true }
      });

      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yy = String(now.getFullYear()).slice(-2);
      const orderNo = `BILL-${dd}${mm}${yy}${trans.id_transaction}`;

      return await tx.transaction.update({
        where: { id_transaction: trans.id_transaction },
        data: { orderNo },
        include: { items: true }
      });
    });

    setIdempotentRecord(clientOfflineId, transaction.id_transaction);
    res.json(transaction);
  } catch (error: any) {
    console.error('Failed to create open bill:', error);
    res.status(500).json({ error: error.message || 'Gagal membuat open bill' });
  }
});

// 3. Update existing open bill (add/edit items, notes, customerName) with Offline Conflict Detection & Resolution
app.put('/api/open-bills/:id', authenticateToken, async (req: any, res: any) => {
  const { id } = req.params;
  const { items, totalAmount, notes, customerName, orderType, expectedSignature, conflictStrategy } = req.body;
  try {
    const billId = parseInt(id);
    if (isNaN(billId)) return res.status(400).json({ error: 'ID tidak valid' });

    const existing = await prisma.transaction.findUnique({
      where: { id_transaction: billId },
      include: { items: true }
    });
    if (!existing) {
      return res.status(409).json({
        code: 'BILL_DELETED_ON_SERVER',
        error: 'Open bill sudah dihapus di server sebelum sinkronisasi.',
        serverBill: null
      });
    }
    if (existing.status !== 'open') {
      return res.status(409).json({
        code: 'BILL_ALREADY_PAID',
        error: `Open bill sudah berstatus "${existing.status}" (dilunasi/ditutup di perangkat lain).`,
        serverBill: existing
      });
    }
    if (orderType && !isDineInOrderType(orderType)) {
      return res.status(400).json({
        error: 'Fitur Open Bill hanya berlaku untuk pelanggan Makan di Tempat (Dine-In). Pelanggan Take Away wajib bayar di muka.'
      });
    }

    // Optimistic concurrency conflict check for offline sync
    const strategy = conflictStrategy || 'client_wins';
    if (strategy === 'check' && expectedSignature) {
      const serverSig = computeServerBillSignature(existing);
      if (serverSig !== expectedSignature) {
        return res.status(409).json({
          code: 'BILL_MODIFIED_CONFLICT',
          error: 'Open bill telah diubah di perangkat lain saat perangkat ini offline.',
          serverBill: existing
        });
      }
    }

    let finalItems = items;
    let finalTotal = safeNum(totalAmount);
    if (strategy === 'merge_items' && Array.isArray(items)) {
      finalItems = mergeOpenBillItems(existing.items, items);
      finalTotal = finalItems.reduce((sum: number, i: any) => sum + safeNum(i.price) * Math.round(safeNum(i.quantity)), 0);
    }

    const allMenus = await prisma.menu.findMany();
    const menuById = new Map<number, any>(allMenus.map(m => [m.id_menu, m]));
    const menuByName = new Map<string, any>(allMenus.map(m => [m.name.trim().toLowerCase(), m]));

    const updated = await prisma.$transaction(async (tx) => {
      if (finalItems && Array.isArray(finalItems)) {
        await tx.transactionItem.deleteMany({ where: { id_transaction: billId } });
        return await tx.transaction.update({
          where: { id_transaction: billId },
          data: {
            totalAmount: finalTotal,
            notes: notes !== undefined ? notes : existing.notes,
            customerName: customerName || existing.customerName,
            orderType: 'Makan di tempat',
            items: {
              create: finalItems.map((item: any) => ({
                menuName: item.name || item.menuName,
                quantity: Math.round(safeNum(item.quantity)),
                price: safeNum(item.price),
                costPrice: resolveCostPriceFromMenus(item, menuById, menuByName),
                notes: item.notes || null,
                id_menu: item.id_menu ? parseInt(item.id_menu) : undefined
              }))
            }
          },
          include: { items: true }
        });
      } else {
        return await tx.transaction.update({
          where: { id_transaction: billId },
          data: {
            notes: notes !== undefined ? notes : existing.notes,
            customerName: customerName || existing.customerName,
            orderType: orderType || existing.orderType
          },
          include: { items: true }
        });
      }
    });

    res.json(updated);
  } catch (error: any) {
    console.error('Failed to update open bill:', error);
    res.status(500).json({ error: error.message || 'Gagal memperbarui open bill' });
  }
});

// 4. Settle / Pay an open bill with Offline Conflict Detection
app.post('/api/open-bills/:id/pay', authenticateToken, async (req: any, res: any) => {
  const { id } = req.params;
  const { paymentType, expectedTotalAmount, expectedSignature, conflictStrategy } = req.body;
  try {
    const billId = parseInt(id);
    if (isNaN(billId)) return res.status(400).json({ error: 'ID tidak valid' });

    const existing = await prisma.transaction.findUnique({
      where: { id_transaction: billId },
      include: { items: true }
    });

    if (!existing) {
      return res.status(409).json({
        code: 'BILL_DELETED_ON_SERVER',
        error: 'Open bill sudah dihapus di server sebelum pelunasan offline disinkronkan.',
        serverBill: null
      });
    }
    if (existing.status !== 'open') {
      return res.status(409).json({
        code: 'BILL_ALREADY_PAID',
        error: 'Open bill ini sudah dilunasi di perangkat lain.',
        serverBill: existing
      });
    }

    if (conflictStrategy === 'check') {
      const amountDiffers =
        expectedTotalAmount !== undefined &&
        expectedTotalAmount !== null &&
        Math.round(safeNum(existing.totalAmount)) !== Math.round(safeNum(expectedTotalAmount));
      const sigDiffers =
        expectedSignature && computeServerBillSignature(existing) !== expectedSignature;

      if (amountDiffers || sigDiffers) {
        return res.status(409).json({
          code: 'BILL_AMOUNT_CHANGED',
          error: `Tagihan Open Bill di server telah berubah (Rp${Math.round(safeNum(existing.totalAmount)).toLocaleString('id-ID')}) sejak perangkat offline.`,
          serverBill: existing
        });
      }
    }

    let alertsToSend: any[] = [];

    const updated = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yy = String(now.getFullYear()).slice(-2);
      const orderNo = `TRX-${dd}${mm}${yy}${existing.id_transaction}`;

      const trans = await tx.transaction.update({
        where: { id_transaction: billId },
        data: {
          status: 'completed',
          paymentType: paymentType || 'CASH',
          orderNo
        },
        include: { items: true }
      });

      // Reduce stock for tracked items
      for (const item of existing.items) {
        let menu = null;
        if (item.id_menu) {
          menu = await tx.menu.findUnique({ where: { id_menu: item.id_menu } });
        }
        if (!menu) {
          menu = await tx.menu.findFirst({ where: { name: item.menuName } });
        }
        if (menu && menu.trackStock) {
          const qty = Math.round(safeNum(item.quantity));
          const updatedMenu = await tx.menu.update({
            where: { id_menu: menu.id_menu },
            data: { stock: { decrement: qty } }
          });
          const newStock = updatedMenu.stock;
          await tx.stockLog.create({
            data: {
              id_menu: menu.id_menu,
              type: 'Penjualan',
              amount: qty,
              resultStock: newStock,
              notes: `Pelunasan Bill #${orderNo}`
            }
          });

          const limit = menu.minStock > 0 ? menu.minStock : 5;
          if (newStock <= 0) {
            alertsToSend.push({ id_menu: menu.id_menu, name: menu.name, stock: newStock, type: 'out' });
          } else if (newStock <= limit) {
            alertsToSend.push({ id_menu: menu.id_menu, name: menu.name, stock: newStock, type: 'low' });
          }
        }
      }

      return trans;
    });

    if (alertsToSend.length > 0) {
      await Promise.allSettled(alertsToSend.map(alert => {
        if (alert.type === 'out') {
          return notificationService.sendOutOfStockAlert(alert.id_menu, alert.name, alert.stock);
        } else {
          return notificationService.sendLowStockAlert(alert.id_menu, alert.name, alert.stock);
        }
      }));
    }

    await notificationService.sendSaleAlert({
      orderNo: updated.orderNo,
      customerName: updated.customerName,
      paymentType: updated.paymentType,
      orderType: updated.orderType,
      totalAmount: updated.totalAmount,
      queueNo: updated.queueNo,
      items: updated.items
    });

    res.json(updated);
  } catch (error: any) {
    console.error('Failed to settle open bill:', error);
    res.status(500).json({ error: error.message || 'Gagal melunasi open bill' });
  }
});

// 5. Cancel / Delete an open bill
app.delete('/api/open-bills/:id', authenticateToken, async (req: any, res: any) => {
  const { id } = req.params;
  try {
    const billId = parseInt(id);
    if (isNaN(billId)) return res.status(400).json({ error: 'ID tidak valid' });

    const existing = await prisma.transaction.findUnique({
      where: { id_transaction: billId },
      include: { items: true }
    });
    if (!existing) {
      return res.json({ message: 'Open bill sudah tidak ada di server', alreadyDeleted: true });
    }
    if (existing.status !== 'open') {
      return res.status(409).json({
        code: 'BILL_ALREADY_PAID',
        error: 'Open bill tidak dapat dibatalkan karena sudah dilunasi di perangkat lain.',
        serverBill: existing
      });
    }

    await prisma.transactionItem.deleteMany({ where: { id_transaction: billId } });
    await prisma.transaction.delete({ where: { id_transaction: billId } });
    res.json({ message: 'Open bill berhasil dibatalkan' });
  } catch (error: any) {
    console.error('Failed to cancel open bill:', error);
    res.status(500).json({ error: error.message || 'Gagal membatalkan open bill' });
  }
});

// ─── USER CRUD ENDPOINTS (ADMIN ONLY) ────────────────────────────────────────
app.get('/api/users', authenticateToken, isAdmin, async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: { id_user: true, username: true, role: true, createdAt: true, updatedAt: true },
      orderBy: { createdAt: 'asc' }
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.post('/api/users', authenticateToken, isAdmin, async (req: any, res: any) => {
  const { username, password, role } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi' });
  }

  const cleanUsername = String(username).trim();
  if (cleanUsername.length < 3) {
    return res.status(400).json({ error: 'Username minimal 3 karakter' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password minimal 6 karakter' });
  }
  const cleanRole = role === 'admin' ? 'admin' : 'cashier';

  try {
    const existing = await prisma.user.findUnique({ where: { username: cleanUsername } });
    if (existing) {
      return res.status(400).json({ error: 'Username sudah digunakan, silakan pilih username lain' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username: cleanUsername, password: hashedPassword, role: cleanRole },
      select: { id_user: true, username: true, role: true, createdAt: true, updatedAt: true }
    });
    res.json(user);
  } catch (error) {
    console.error('Failed to create user:', error);
    res.status(500).json({ error: 'Gagal membuat akun pengguna' });
  }
});

app.put('/api/users/:id', authenticateToken, isAdmin, async (req: any, res: any) => {
  const { id } = req.params;
  const { username, password, role } = req.body;
  const userId = parseInt(id);
  if (isNaN(userId)) return res.status(400).json({ error: 'ID tidak valid' });

  try {
    const targetUser = await prisma.user.findUnique({ where: { id_user: userId } });
    if (!targetUser) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });

    const data: any = {};

    // 1. Username handling
    if (username && username.trim() !== targetUser.username) {
      const cleanUsername = username.trim();
      if (cleanUsername.length < 3) {
        return res.status(400).json({ error: 'Username minimal 3 karakter' });
      }
      const existing = await prisma.user.findUnique({ where: { username: cleanUsername } });
      if (existing) {
        return res.status(400).json({ error: 'Username sudah digunakan oleh akun lain' });
      }
      data.username = cleanUsername;
    }

    // 2. Role handling with last-admin demote protection
    if (role && (role === 'admin' || role === 'cashier')) {
      if (targetUser.role === 'admin' && role === 'cashier') {
        const adminCount = await prisma.user.count({ where: { role: 'admin' } });
        if (adminCount <= 1) {
          return res.status(400).json({ error: 'Tidak dapat mengubah role admin terakhir menjadi kasir' });
        }
      }
      data.role = role;
    }

    // 3. Password handling
    if (password && String(password).trim() !== '') {
      if (String(password).length < 6) {
        return res.status(400).json({ error: 'Password baru minimal 6 karakter' });
      }
      data.password = await bcrypt.hash(password, 10);
    }

    const updatedUser = await prisma.user.update({
      where: { id_user: userId },
      data,
      select: { id_user: true, username: true, role: true, createdAt: true, updatedAt: true }
    });
    res.json(updatedUser);
  } catch (error) {
    console.error('Failed to update user:', error);
    res.status(500).json({ error: 'Gagal memperbarui akun pengguna' });
  }
});

app.delete('/api/users/:id', authenticateToken, isAdmin, async (req: any, res: any) => {
  const { id } = req.params;
  try {
    const userId = parseInt(id);
    if (isNaN(userId)) return res.status(400).json({ error: 'ID tidak valid' });

    const user = await prisma.user.findUnique({ where: { id_user: userId } });
    if (!user) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });

    // Prevent deleting the last admin
    if (user.role === 'admin') {
      const adminCount = await prisma.user.count({ where: { role: 'admin' } });
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Tidak bisa menghapus akun admin terakhir' });
      }
    }

    // Prevent deleting own current logged-in account
    if (req.user && req.user.id_user === userId) {
      return res.status(400).json({ error: 'Anda tidak bisa menghapus akun yang sedang Anda gunakan saat ini' });
    }

    await prisma.user.delete({ where: { id_user: userId } });
    res.json({ message: 'Akun berhasil dihapus' });
  } catch (error) {
    res.status(500).json({ error: 'Gagal menghapus akun pengguna' });
  }
});

// ─── EXPENSE CRUD ENDPOINTS ───────────────────────────────────────────────────
app.get('/api/expenses', authenticateToken, async (req, res) => {
  try {
    const expenses = await prisma.expense.findMany({ orderBy: { date: 'desc' } });
    res.json(expenses);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch expenses' });
  }
});

app.post('/api/expenses', authenticateToken, async (req: any, res: any) => {
  const { description, amount, date } = req.body;
  if (!description || !amount) return res.status(400).json({ error: 'Description and amount required' });
  try {
    const expense = await prisma.expense.create({
      data: {
        description,
        amount: safeNum(amount),
        date: date ? new Date(date) : new Date()
      }
    });
    res.json(expense);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create expense' });
  }
});

app.delete('/api/expenses/:id', authenticateToken, isAdmin, async (req: any, res: any) => {
  const { id } = req.params;
  try {
    await prisma.expense.delete({ where: { id_expense: parseInt(id) } });
    res.json({ message: 'Expense deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete expense' });
  }
});

// ─── ALERTS ENDPOINTS ───────────────────────────────────────────────────────────
app.get('/api/alerts/history', authenticateToken, async (req, res) => {
  try {
    const alerts = await prisma.stockAlert.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { menu: { select: { name: true } } }
    });
    res.json(alerts);
  } catch (error) {
    console.error('Failed to fetch alerts:', error);
    res.status(500).json({ error: 'Failed to fetch alerts' });
  }
});

app.post('/api/alerts/test', authenticateToken, isAdmin, async (req: any, res: any) => {
  try {
    const results = await notificationService.testBotConnections();
    const anySuccess = results.telegram.ok || results.discord.ok;
    const summaryParts = [
      `Telegram: ${results.telegram.message}`,
      `Discord: ${results.discord.message}`
    ];

    if (anySuccess) {
      res.json({
        message: summaryParts.join(' | '),
        results
      });
    } else {
      res.status(400).json({
        error: summaryParts.join(' | '),
        results
      });
    }
  } catch (error) {
    console.error('Failed to send test alert:', error);
    res.status(500).json({ error: 'Failed to send test alert' });
  }
});

// Telegram webhook (untuk deployment serverless/Vercel). Di lokal bot memakai long polling otomatis.
app.post('/api/telegram/webhook', async (req: any, res: any) => {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (expectedSecret) {
    const incomingSecret = req.headers['x-telegram-bot-api-secret-token'];
    if (incomingSecret !== expectedSecret) {
      return res.sendStatus(403);
    }
  }
  try {
    await handleTelegramUpdate(req.body);
  } catch (e) {
    console.error('[TELEGRAM WEBHOOK]', e);
  }
  res.sendStatus(200);
});

app.post('/api/telegram/set-webhook', authenticateToken, isAdmin, async (req: any, res: any) => {
  const { url } = req.body || {};
  const { telegramToken } = await (await import('./services/notificationService')).getNotificationConfig();
  if (!telegramToken || !url) return res.status(400).json({ error: 'Token Telegram atau URL belum diisi' });
  const webhookPayload: any = {
    url: `${String(url).replace(/\/$/, '')}/api/telegram/webhook`,
    allowed_updates: ['message', 'callback_query']
  };
  if (process.env.TELEGRAM_WEBHOOK_SECRET) {
    webhookPayload.secret_token = process.env.TELEGRAM_WEBHOOK_SECRET;
  }
  const r = await fetch(`https://api.telegram.org/bot${telegramToken}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(webhookPayload)
  });
  res.json(await r.json().catch(() => ({})));
});

app.post('/api/reports/send-daily', authenticateToken, isAdmin, async (req: any, res: any) => {
  try {
    await sendDailySummary((text, title) => notificationService.sendReport(text, title));
    res.json({ message: 'Laporan penjualan hari ini terkirim ke Telegram & Discord' });
  } catch (e) {
    res.status(500).json({ error: 'Gagal mengirim laporan harian' });
  }
});

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Backend API listening on http://localhost:${PORT}`);
  });

  // Bot owner Telegram (long polling) + laporan harian otomatis pukul 21:00
  startTelegramPolling().catch(console.error);
  let lastDailyKey = '';
  setInterval(() => {
    const now = new Date();
    const key = now.toISOString().slice(0, 10);
    if (now.getHours() === 21 && now.getMinutes() === 0 && lastDailyKey !== key) {
      lastDailyKey = key;
      sendDailySummary((text, title) => notificationService.sendReport(text, title)).catch(console.error);
    }
  }, 30000);
}

module.exports = app;
