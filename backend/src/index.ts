import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { notificationService, addSseClient, removeSseClient } from './services/notificationService';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';

// Helper for numeric safety
const safeNum = (val: any): number => {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return val;
  const parsed = parseFloat(val.toString());
  return isNaN(parsed) ? 0 : parsed;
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
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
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
app.get('/api/telegram/get-chat-id', async (req: any, res: any) => {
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
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  const user = await prisma.user.findUnique({ where: { username } });

  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  if (password !== user.password) {
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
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
    price, priceTakeaway, priceDelivery, priceDineIn,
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
    price, priceTakeaway, priceDelivery, priceDineIn,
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

// TRANSACTIONS ENDPOINTS
app.post('/api/transactions', async (req, res) => {
  const { orderType, paymentType, totalAmount, items, cashierName, notes, customerName } = req.body;

  try {
    let alertsToSend: any[] = [];
    
    const transaction = await prisma.$transaction(async (tx) => {
      const queueNo = await getNextQueueNo(tx);

      const trans = await tx.transaction.create({
        data: {
          orderType: orderType || 'dine-in',
          paymentType: paymentType || 'cash',
          totalAmount: safeNum(totalAmount),
          cashierName: cashierName || 'Kasir',
          customerName: customerName || 'Umum / Guest',
          notes: notes || '',
          queueNo,
          items: {
            create: items.map((item: any) => ({
              menuName: item.name || item.menuName,
              quantity: Math.round(safeNum(item.quantity)),
              price: safeNum(item.price),
              notes: item.notes || null,
              id_menu: item.id_menu ? parseInt(item.id_menu) : undefined
            }))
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

// REPORTS ENDPOINT
app.get('/api/reports/sales', authenticateToken, isAdmin, async (req, res) => {
  const transactions = await prisma.transaction.findMany({
    where: {
      status: { notIn: ['refund', 'cancelled', 'open', 'pending'] }
    }
  });
  const totalSales = transactions.reduce((sum, t) => sum + t.totalAmount, 0);
  res.json({ totalTransactions: transactions.length, totalSales });
});

// ─── CUSTOMER ENDPOINTS ───────────────────────────────────────────────────────
// Public customer register/upsert for Self-Order CRM (Write-only, protecting customer privacy)
app.post('/api/public/customers', async (req, res) => {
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
app.post('/api/online-order', async (req, res) => {
  const { customerName, customerPhone, customerEmail, customerAddress, orderType, orderNotes, items } = req.body;
  if (!items || items.length === 0) return res.status(400).json({ error: 'Items required' });

  try {
    const totalAmount = items.reduce((sum: number, i: any) => sum + (safeNum(i.price) * safeNum(i.quantity)), 0);

    // Fetch existing menu IDs to avoid foreign key violations (P2003)
    const existingMenuRecords = await prisma.menu.findMany({ select: { id_menu: true } });
    const validMenuIds = new Set(existingMenuRecords.map(m => m.id_menu));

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
            create: items.map((item: any) => ({
              menuName: item.name,
              quantity: Math.round(safeNum(item.quantity)),
              price: safeNum(item.price),
              notes: item.notes || null,
              id_menu: (item.id_menu && validMenuIds.has(parseInt(item.id_menu))) ? parseInt(item.id_menu) : undefined
            }))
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

// Cashier: get pending online orders
app.get('/api/online-orders/pending', authenticateToken, async (req, res) => {
  try {
    const orders = await prisma.transaction.findMany({
      where: { orderNo: { startsWith: 'ONL-' }, status: { in: ['pending', 'confirmed'] } },
      include: { items: true },
      orderBy: { createdAt: 'desc' }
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
    const data: any = { status };
    if (paymentType) data.paymentType = paymentType;
    
    // Set cashier name if it's currently empty/placeholder (common for online orders)
    if (req.user && req.user.username) {
      data.cashierName = req.user.username;
    }

    const updated = await prisma.transaction.update({
      where: { id_transaction: parseInt(id) },
      data,
      include: { items: true }
    });

    // If completing, reduce stock
    if (status === 'completed') {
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

// 2. Create new open bill
app.post('/api/open-bills', authenticateToken, async (req: any, res: any) => {
  const { orderType, totalAmount, items, cashierName, notes, customerName } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Item pesanan tidak boleh kosong' });
  }

  try {
    const transaction = await prisma.$transaction(async (tx) => {
      const queueNo = await getNextQueueNo(tx);

      const trans = await tx.transaction.create({
        data: {
          orderType: orderType || 'Makan di tempat',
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

    res.json(transaction);
  } catch (error: any) {
    console.error('Failed to create open bill:', error);
    res.status(500).json({ error: error.message || 'Gagal membuat open bill' });
  }
});

// 3. Update existing open bill (add/edit items, notes, customerName)
app.put('/api/open-bills/:id', authenticateToken, async (req: any, res: any) => {
  const { id } = req.params;
  const { items, totalAmount, notes, customerName, orderType } = req.body;
  try {
    const billId = parseInt(id);
    if (isNaN(billId)) return res.status(400).json({ error: 'ID tidak valid' });

    const existing = await prisma.transaction.findUnique({ where: { id_transaction: billId } });
    if (!existing || existing.status !== 'open') {
      return res.status(404).json({ error: 'Open bill tidak ditemukan atau sudah ditutup' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (items && Array.isArray(items)) {
        await tx.transactionItem.deleteMany({ where: { id_transaction: billId } });
        return await tx.transaction.update({
          where: { id_transaction: billId },
          data: {
            totalAmount: safeNum(totalAmount),
            notes: notes !== undefined ? notes : existing.notes,
            customerName: customerName || existing.customerName,
            orderType: orderType || existing.orderType,
            items: {
              create: items.map((item: any) => ({
                menuName: item.name || item.menuName,
                quantity: Math.round(safeNum(item.quantity)),
                price: safeNum(item.price),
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

// 4. Settle / Pay an open bill
app.post('/api/open-bills/:id/pay', authenticateToken, async (req: any, res: any) => {
  const { id } = req.params;
  const { paymentType } = req.body;
  try {
    const billId = parseInt(id);
    if (isNaN(billId)) return res.status(400).json({ error: 'ID tidak valid' });

    const existing = await prisma.transaction.findUnique({
      where: { id_transaction: billId },
      include: { items: true }
    });

    if (!existing || existing.status !== 'open') {
      return res.status(404).json({ error: 'Open bill tidak ditemukan atau sudah lunas' });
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

    const existing = await prisma.transaction.findUnique({ where: { id_transaction: billId } });
    if (!existing) {
      return res.status(404).json({ error: 'Open bill tidak ditemukan' });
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
    // This will force a test alert to Telegram and Discord bypassing anti-spam
    // It creates a dummy alert for a random menu or a fake menu
    const menu = await prisma.menu.findFirst();
    const menuName = menu ? menu.name : 'TEST MENU';
    
    // We will just invoke the notificationService directly but using a fake stock
    // Wait, notificationService directly writes to DB, which is fine for testing
    if (menu) {
      await notificationService.sendOutOfStockAlert(menu.id_menu, `[TEST] ${menuName}`, -99);
      res.json({ message: 'Test notification sent! Check your Telegram/Discord.' });
    } else {
      res.status(400).json({ error: 'No menu available to test.' });
    }
  } catch (error) {
    console.error('Failed to send test alert:', error);
    res.status(500).json({ error: 'Failed to send test alert' });
  }
});

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Backend API listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
