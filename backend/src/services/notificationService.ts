import { PrismaClient } from '@prisma/client';
import { Response } from 'express';

const prisma = new PrismaClient();

// SSE Client subscribers for realtime push
const sseClients: Map<string, Response> = new Map();

export function addSseClient(id: string, res: Response) {
  sseClients.set(id, res);
  console.log(`[SSE] Client connected: ${id}. Total: ${sseClients.size}`);
}

export function removeSseClient(id: string) {
  sseClients.delete(id);
  console.log(`[SSE] Client disconnected: ${id}. Total: ${sseClients.size}`);
}

function broadcastSseAlert(data: object) {
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  for (const [id, res] of sseClients.entries()) {
    try {
      res.write(payload);
    } catch (e) {
      console.error(`[SSE] Error writing to client ${id}, removing.`);
      sseClients.delete(id);
    }
  }
  console.log(`[SSE BROADCAST] Sent alert to ${sseClients.size} clients.`);
}

export async function getNotificationConfig() {
  const settings = await prisma.setting.findMany({
    where: { key: { in: ['telegram_bot_token', 'telegram_chat_id', 'discord_webhook_url'] } }
  });
  const map = settings.reduce((acc: any, s) => ({ ...acc, [s.key]: s.value }), {});
  return {
    telegramToken: (map['telegram_bot_token'] || '').trim() || (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    telegramChatId: (map['telegram_chat_id'] || '').trim() || (process.env.TELEGRAM_CHAT_ID || '').trim(),
    discordWebhook: (map['discord_webhook_url'] || '').trim() || (process.env.DISCORD_WEBHOOK_URL || '').trim()
  };
}

class NotificationService {
  constructor() {}

  async sendLowStockAlert(idMenu: number, name: string, stock: number) {
    try {
      // 1. Get Tokens from env (primary) or DB (fallback)
      const { telegramToken, telegramChatId, discordWebhook } = await getNotificationConfig();

      console.log(`[ALERT TRIGGERED] ${name} stok rendah: ${stock}`);

      const now = new Date();
      const timeStr = now.toLocaleString('id-ID', {
        weekday: 'long', year: 'numeric', month: 'long',
        day: 'numeric', hour: '2-digit', minute: '2-digit'
      });

      const statusEmoji = stock <= 0 ? '🔴' : stock <= 2 ? '🟠' : '🟡';
      const statusLabel = stock <= 0 ? 'HABIS / MINUS' : stock <= 2 ? 'KRITIS' : 'RENDAH';

      // 3. Realtime SSE Push ke Frontend (SELALU DIKIRIM agar popup selalu muncul di kasir tiap transaksi)
      broadcastSseAlert({
        type: 'LOW_STOCK',
        idMenu,
        name,
        stock,
        statusLabel,
        statusEmoji,
        time: now.toISOString()
      });

      // 4. Telegram Alert (HTML Mode — lebih kaya)
      if (telegramToken && telegramChatId) {
        const telegramMsg = `${statusEmoji} <b>PERINGATAN STOK ${statusLabel}</b>

╔══════════════════════╗
  🍜 Soto Bening Ambarawa
╚══════════════════════╝

📦 <b>Produk:</b> <code>${name}</code>
📉 <b>Sisa Stok:</b> <b>${stock} item</b>
🔔 <b>Status:</b> ${statusLabel}

${stock <= 0
    ? '⛔ Stok <b>HABIS</b>! Pesanan tetap berjalan (stok minus).'
    : `⚠️ Stok tinggal <b>${stock}</b>. Segera lakukan pengadaan ulang.`}

🕐 <i>${timeStr}</i>

<i>— Sistem POS Soto Bening Ambarawa</i>`;

        try {
          const url = `https://api.telegram.org/bot${telegramToken}/sendMessage`;
          const tgRes = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: telegramChatId,
              text: telegramMsg,
              parse_mode: 'HTML'
            })
          });

          if (tgRes.ok) {
            console.log(`[TELEGRAM ✅] Alert terkirim untuk: ${name}`);
          } else {
            const errText = await tgRes.text();
            console.error(`[TELEGRAM ❌] Gagal:`, errText);
          }
        } catch (e) {
          console.error('[TELEGRAM FETCH ❌]', e);
        }
      } else {
        console.log('[TELEGRAM MOCK] Token atau Chat ID belum diset di .env');
      }

      // 5. Discord Alert (Rich Embed)
      if (discordWebhook) {
        const stockBar = '█'.repeat(Math.max(0, Math.min(stock, 10))) + '░'.repeat(Math.max(0, 10 - Math.min(stock, 10)));
        const embedColor = stock <= 0 ? 0xd9534f : stock <= 2 ? 0xff6b00 : 0xffc107;

        try {
          const discordRes = await fetch(discordWebhook, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: '🍜 POS Soto Ambarawa',
              avatar_url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64/1f35c.png',
              content: `${statusEmoji} **Peringatan Stok ${statusLabel}!** <@everyone>`,
              embeds: [{
                title: `${statusEmoji} ${name}`,
                description: stock <= 0
                  ? `> ⛔ Stok produk ini **HABIS**. Transaksi masih berjalan dalam mode minus.`
                  : `> ⚠️ Stok **mendekati batas minimum**. Mohon segera lakukan pengadaan.`,
                color: embedColor,
                fields: [
                  {
                    name: '📦 Nama Produk',
                    value: `\`${name}\``,
                    inline: true
                  },
                  {
                    name: '📉 Sisa Stok',
                    value: `**${stock} item**`,
                    inline: true
                  },
                  {
                    name: '🔴 Status',
                    value: `**${statusLabel}**`,
                    inline: true
                  },
                  {
                    name: '📊 Indikator Stok',
                    value: `\`[${stockBar}] ${stock}/10\``,
                    inline: false
                  }
                ],
                thumbnail: {
                  url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64/26a0.png'
                },
                footer: {
                  text: `Soto Bening Ambarawa • Sistem POS Otomatis`,
                  icon_url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64/1f35c.png'
                },
                timestamp: now.toISOString()
              }]
            })
          });

          if (discordRes.ok) {
            console.log(`[DISCORD ✅] Webhook sukses untuk: ${name}`);
          } else {
            const errText = await discordRes.text();
            console.error(`[DISCORD ❌] Gagal:`, errText);
          }
        } catch (e) {
          console.error('[DISCORD FETCH ❌]', e);
        }
      } else {
        console.log('[DISCORD MOCK] Webhook URL belum diset di .env');
      }

      // 6. Catat ke database
      await prisma.stockAlert.create({
        data: {
          id_menu: idMenu,
          triggeredStock: stock,
          channel: 'SSE, Telegram, Discord',
          status: 'sent'
        }
      });

    } catch (error) {
      console.error('❌ NotificationService Error:', error);
    }
  }

  // ─── Khusus alert STOK HABIS (stock <= 0) ──────────────────────────────
  // Anti-spam terpisah: max 1x per jam per produk, tapi tidak terganggu oleh low-stock alert
  async sendOutOfStockAlert(idMenu: number, name: string, stock: number) {
    try {
      const { telegramToken, telegramChatId, discordWebhook } = await getNotificationConfig();

      console.log(`[OUT OF STOCK] ${name}: ${stock}`);

      const now = new Date();
      const timeStr = now.toLocaleString('id-ID', {
        weekday: 'long', year: 'numeric', month: 'long',
        day: 'numeric', hour: '2-digit', minute: '2-digit'
      });

      const statusEmoji = '🔴';
      const statusLabel = 'STOK HABIS';

      // Realtime SSE Push ke Frontend (SELALU DIKIRIM)
      broadcastSseAlert({
        type: 'OUT_OF_STOCK',
        idMenu,
        name,
        stock,
        statusLabel,
        statusEmoji,
        time: now.toISOString()
      });

      // Telegram — pesan urgent merah
      if (telegramToken && telegramChatId) {
        const msg = `🚨 <b>STOK ${stock < 0 ? 'MINUS' : 'HABIS'}!</b>

🔴 Produk <code>${name}</code> stoknya sudah <b>${stock < 0 ? `minus (${stock})` : 'HABIS (0)'}</b>!

╔══════════════════════╗
  🍜 Soto Bening Ambarawa
╚══════════════════════╝

📦 <b>Produk:</b> <code>${name}</code>
📉 <b>Stok Sekarang:</b> <b>${stock}</b>
⚠️ <b>Aksi:</b> Pesanan masih bisa masuk. Segera lakukan pengadaan!

🕐 <i>${timeStr}</i>
<i>— Sistem POS Soto Bening Ambarawa</i>`;

        try {
          const tgRes = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: telegramChatId, text: msg, parse_mode: 'HTML' })
          });
          if (tgRes.ok) console.log(`[TELEGRAM ✅ HABIS] Alert stok habis: ${name}`);
          else console.error(`[TELEGRAM ❌ HABIS]`, await tgRes.text());
        } catch (e) { console.error('[TELEGRAM FETCH HABIS ❌]', e); }
      }

      // Discord — embed merah tua
      if (discordWebhook) {
        try {
          const discordRes = await fetch(discordWebhook, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: '🍜 POS Soto Ambarawa',
              content: `🚨 **STOK ${stock < 0 ? 'MINUS' : 'HABIS'}!** <@everyone>`,
              embeds: [{
                title: `🚨 ${name} — STOK ${stock < 0 ? `MINUS (${stock})` : 'HABIS'}!`,
                description: stock < 0
                  ? `> Stok produk ini sedang **minus (${stock})**. Pesanan tetap bisa masuk!\n> Segera lakukan pengadaan stok.`
                  : `> Stok produk ini sudah **HABIS (0)**. Pesanan tetap bisa masuk!\n> Segera lakukan pengadaan stok.`,
                color: 0xc0392b, // merah tua
                fields: [
                  { name: '📦 Produk', value: `\`${name}\``, inline: true },
                  { name: '📉 Stok', value: `**${stock}**`, inline: true },
                  { name: '🔴 Status', value: stock < 0 ? '**MINUS**' : '**HABIS**', inline: true },
                  { name: '⚡ Tindakan', value: 'Lakukan pengadaan stok segera!', inline: false }
                ],
                footer: { text: 'Soto Bening Ambarawa • Sistem POS Otomatis' },
                timestamp: now.toISOString()
              }]
            })
          });
          if (discordRes.ok) console.log(`[DISCORD ✅ HABIS] Triggered untuk: ${name}`);
          else console.error(`[DISCORD ❌ HABIS]`, await discordRes.text());
        } catch (e) { console.error('[DISCORD FETCH HABIS ❌]', e); }
      }

      // Catat ke database
      await prisma.stockAlert.create({
        data: {
          id_menu: idMenu > 0 ? idMenu : 1,
          triggeredStock: stock,
          channel: 'OUT_OF_STOCK: SSE, Telegram, Discord',
          status: 'sent'
        }
      });

    } catch (error) {
      console.error('❌ OutOfStockAlert Error:', error);
    }
  }

  // ─── Khusus alert PENAMBAHAN STOK (RESTOCK) ──────────────────────────────
  async sendRestockAlert(idMenu: number, name: string, addedAmount: number, newStock: number, notes?: string) {
    try {
      const { telegramToken, telegramChatId, discordWebhook } = await getNotificationConfig();

      console.log(`[RESTOCK] ${name} ditambahkan: +${addedAmount}. Stok baru: ${newStock}`);

      const now = new Date();
      const timeStr = now.toLocaleString('id-ID', {
        weekday: 'long', year: 'numeric', month: 'long',
        day: 'numeric', hour: '2-digit', minute: '2-digit'
      });

      const statusEmoji = '🟢';
      const statusLabel = 'PENAMBAHAN STOK';

      // 1. Realtime SSE Push ke Frontend (SELALU DIKIRIM)
      broadcastSseAlert({
        type: 'RESTOCK',
        idMenu,
        name,
        addedAmount,
        stock: newStock,
        statusLabel,
        statusEmoji,
        time: now.toISOString()
      });

      // 2. Telegram Alert
      if (telegramToken && telegramChatId) {
        const msg = `🟢 <b>PENAMBAHAN STOK (RESTOCK)</b>
        
╔══════════════════════╗
  🍜 Soto Bening Ambarawa
╚══════════════════════╝

📦 <b>Produk:</b> <code>${name}</code>
➕ <b>Jumlah Ditambah:</b> <b>+${addedAmount} item</b>
📈 <b>Stok Sekarang:</b> <b>${newStock} item</b>
📝 <b>Keterangan:</b> ${notes || 'Penyesuaian stok manual'}

🕐 <i>${timeStr}</i>
<i>— Sistem POS Soto Bening Ambarawa</i>`;

        try {
          const tgRes = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: telegramChatId, text: msg, parse_mode: 'HTML' })
          });
          if (tgRes.ok) console.log(`[TELEGRAM ✅ RESTOCK] Alert sukses: ${name}`);
          else console.error(`[TELEGRAM ❌ RESTOCK]`, await tgRes.text());
        } catch (e) { console.error('[TELEGRAM FETCH RESTOCK ❌]', e); }
      }

      // 3. Discord Alert
      if (discordWebhook) {
        try {
          const discordRes = await fetch(discordWebhook, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: '🍜 POS Soto Ambarawa',
              avatar_url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64/1f35c.png',
              content: `🟢 **Penambahan Stok ${name}!**`,
              embeds: [{
                title: `🟢 ${name} — RESTOCK`,
                description: `> Stok produk ini baru saja ditambahkan / diperbarui.`,
                color: 0x2ecc71, // Hijau
                fields: [
                  { name: '📦 Produk', value: `\`${name}\``, inline: true },
                  { name: '➕ Ditambah', value: `**+${addedAmount}**`, inline: true },
                  { name: '📈 Stok Baru', value: `**${newStock}**`, inline: true },
                  { name: '📝 Info', value: notes || 'Penyesuaian stok manual', inline: false }
                ],
                footer: { text: 'Soto Bening Ambarawa • Sistem POS Otomatis' },
                timestamp: now.toISOString()
              }]
            })
          });
          if (discordRes.ok) console.log(`[DISCORD ✅ RESTOCK] Webhook sukses: ${name}`);
          else console.error(`[DISCORD ❌ RESTOCK]`, await discordRes.text());
        } catch (e) { console.error('[DISCORD FETCH RESTOCK ❌]', e); }
      }

      // 4. Catat ke database
      await prisma.stockAlert.create({
        data: {
          id_menu: idMenu > 0 ? idMenu : 1,
          triggeredStock: newStock,
          channel: 'RESTOCK: SSE, Telegram, Discord',
          status: 'sent'
        }
      });

    } catch (error) {
      console.error('❌ RestockAlert Error:', error);
    }
  }

  // ─── Notifikasi Pesanan Online Baru ─────────────────────────────────────────
  async sendNewOnlineOrderAlert(orderNo: string, customerName: string, totalAmount: number, items: any[]) {
    try {
      const { telegramToken, telegramChatId, discordWebhook } = await getNotificationConfig();

      const now = new Date();
      const timeStr = now.toLocaleString('id-ID', {
        weekday: 'long', year: 'numeric', month: 'long',
        day: 'numeric', hour: '2-digit', minute: '2-digit'
      });

      console.log(`[NEW ONLINE ORDER] #${orderNo} by ${customerName}`);

      // 1. SSE realtime ke frontend (untuk update badge dan popup)
      broadcastSseAlert({
        type: 'NEW_ONLINE_ORDER',
        orderNo,
        customerName,
        totalAmount,
        time: now.toISOString()
      });

      // 2. Telegram - Detail pesanan lengkap
      if (telegramToken && telegramChatId) {
        const itemLines = items.map(i => `• ${i.name} (x${i.quantity})`).join('\n');
        const telegramMsg = `🛍️ <b>PESANAN ONLINE BARU!</b>

╔══════════════════════╗
  🍜 Soto Bening Ambarawa
╚══════════════════════╝

📦 <b>No. Pesanan:</b> <code>#${orderNo}</code>
👤 <b>Pelanggan:</b> <code>${customerName || '-'}</code>
💰 <b>Total Tagihan:</b> <b>Rp${totalAmount.toLocaleString('id-ID')}</b>

📋 <b>Detail Pesanan:</b>
${itemLines}

<i>Silakan cek menu Toko Online di aplikasi kasir untuk melakukan konfirmasi.</i>

🕐 <i>${timeStr}</i>
<i>— Sistem POS Soto Bening Ambarawa</i>`;

        try {
          await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: telegramChatId,
              text: telegramMsg,
              parse_mode: 'HTML'
            })
          });
        } catch (e) { console.error('[TELEGRAM NEW ORDER ❌]', e); }
      }

      // 3. Discord - Embed rapi
      if (discordWebhook) {
        try {
          await fetch(discordWebhook, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: '🛍️ Toko Online Soto Ambarawa',
              avatar_url: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64/1f6d2.png',
              content: `🛍️ **Ada Pesanan Online Baru!** <@everyone>`,
              embeds: [{
                title: `🛒 Pesanan #${orderNo}`,
                description: `Satu pesanan baru masuk dari toko online dan menunggu pembayaran di kasir.`,
                color: 0x2ecc71, // Emerald green
                fields: [
                  { name: '👤 Pelanggan', value: `\`${customerName || '-'}\``, inline: true },
                  { name: '💰 Total', value: `**Rp${totalAmount.toLocaleString('id-ID')}**`, inline: true },
                  { name: '📋 Daftar Item', value: items.map(i => `• ${i.name} (x${i.quantity})`).join('\n') || '-' }
                ],
                footer: { text: 'Soto Bening Ambarawa • Sistem Toko Online' },
                timestamp: now.toISOString()
              }]
            })
          });
        } catch (e) { console.error('[DISCORD NEW ORDER ❌]', e); }
      }
    } catch (e) {
      console.error('❌ NewOnlineOrderAlert Error:', e);
    }
  }

  // ─── Notifikasi Penjualan Selesai (transaksi lunas) ──────────────────────
  async sendSaleAlert(trx: { orderNo?: string | null; customerName?: string | null; paymentType?: string | null; orderType?: string | null; totalAmount: number; queueNo?: number | null; items: any[] }) {
    try {
      const { telegramToken, telegramChatId, discordWebhook } = await getNotificationConfig();
      const now = new Date();
      const timeStr = now.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      const itemLines = (trx.items || []).map(i => `• ${i.quantity}x ${i.menuName || i.name}`).join('\n');
      const total = `Rp${Math.round(trx.totalAmount || 0).toLocaleString('id-ID')}`;
      const esc = (s: any) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      if (telegramToken && telegramChatId) {
        const msg = `💰 <b>PENJUALAN BARU</b>\n\n🧾 <code>${esc(trx.orderNo || '-')}</code>${trx.queueNo ? ` · Antrean #${trx.queueNo}` : ''}\n👤 ${esc(trx.customerName || 'Umum / Guest')}\n🍽️ ${esc(trx.orderType || '-')} · 💳 ${esc(trx.paymentType || '-')}\n\n${esc(itemLines)}\n\n<b>Total: ${total}</b>\n🕐 <i>${timeStr}</i>`;
        await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: telegramChatId, text: msg, parse_mode: 'HTML' })
        }).catch(e => console.error('[TELEGRAM SALE ❌]', e));
      }

      if (discordWebhook) {
        await fetch(discordWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: '🍜 POS Soto Ambarawa',
            embeds: [{
              title: `💰 Penjualan Baru ${trx.orderNo || ''}`,
              color: 0x10b981,
              fields: [
                { name: 'Pelanggan', value: trx.customerName || 'Umum / Guest', inline: true },
                { name: 'Tipe / Bayar', value: `${trx.orderType || '-'} · ${trx.paymentType || '-'}`, inline: true },
                { name: 'Total', value: `**${total}**`, inline: true },
                { name: 'Menu', value: itemLines || '-' }
              ],
              footer: { text: 'Soto Bening Ambarawa • Penjualan' },
              timestamp: now.toISOString()
            }]
          })
        }).catch(e => console.error('[DISCORD SALE ❌]', e));
      }
    } catch (e) {
      console.error('❌ SaleAlert Error:', e);
    }
  }

  // ─── Kirim laporan teks (HTML Telegram) ke Telegram & Discord ──────────────
  async sendReport(htmlText: string, title: string) {
    const { telegramToken, telegramChatId, discordWebhook } = await getNotificationConfig();
    if (telegramToken && telegramChatId) {
      await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: telegramChatId, text: htmlText, parse_mode: 'HTML' })
      }).catch(e => console.error('[TELEGRAM REPORT ❌]', e));
    }
    if (discordWebhook) {
      const plain = htmlText
        .replace(/<b>(.*?)<\/b>/g, '**$1**')
        .replace(/<i>(.*?)<\/i>/g, '*$1*')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
      await fetch(discordWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: '🍜 POS Soto Ambarawa',
          embeds: [{ title, description: plain.slice(0, 3900), color: 0x001d3d, timestamp: new Date().toISOString() }]
        })
      }).catch(e => console.error('[DISCORD REPORT ❌]', e));
    }
  }

  // ─── Test Koneksi Bot Telegram & Discord (untuk persiapan demo) ────────────
  async testBotConnections() {
    const { telegramToken, telegramChatId, discordWebhook } = await getNotificationConfig();
    const now = new Date();
    const timeStr = now.toLocaleString('id-ID', {
      weekday: 'long', year: 'numeric', month: 'long',
      day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const result: {
      telegram: { configured: boolean; ok: boolean; message: string };
      discord: { configured: boolean; ok: boolean; message: string };
    } = {
      telegram: { configured: false, ok: false, message: 'Token atau Chat ID Telegram belum diisi.' },
      discord: { configured: false, ok: false, message: 'Discord Webhook URL belum diisi.' }
    };

    if (telegramToken && telegramChatId) {
      result.telegram.configured = true;
      try {
        const tgRes = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: telegramChatId,
            text: `✅ <b>TEST KONEKSI BOT BERHASIL</b>\n\n🍜 <b>Soto Bening Ambarawa POS</b>\nBot Telegram aktif dan siap menerima notifikasi stok menipis & pesanan masuk.\n\n🕐 <i>${timeStr}</i>`,
            parse_mode: 'HTML'
          })
        });
        if (tgRes.ok) {
          result.telegram.ok = true;
          result.telegram.message = 'Telegram terkoneksi & pesan uji berhasil dikirim!';
        } else {
          const errBody: any = await tgRes.json().catch(() => ({}));
          result.telegram.message = `Gagal (${tgRes.status}): ${errBody.description || 'Token kedaluwarsa atau Chat ID tidak valid.'}`;
        }
      } catch (e: any) {
        result.telegram.message = `Error jaringan Telegram: ${e.message || String(e)}`;
      }
    }

    if (discordWebhook) {
      result.discord.configured = true;
      try {
        const discordRes = await fetch(discordWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: '🍜 POS Soto Ambarawa',
            embeds: [{
              title: '✅ Test Koneksi Webhook Berhasil',
              description: 'Bot Discord aktif dan siap menerima notifikasi stok menipis & pesanan masuk.',
              color: 0x10b981,
              footer: { text: 'Soto Bening Ambarawa • Sistem POS Otomatis' },
              timestamp: now.toISOString()
            }]
          })
        });
        if (discordRes.ok) {
          result.discord.ok = true;
          result.discord.message = 'Discord Webhook terkoneksi & pesan uji berhasil dikirim!';
        } else {
          const errText = await discordRes.text().catch(() => '');
          result.discord.message = `Gagal (${discordRes.status}): Webhook tidak valid atau sudah dihapus. ${errText.slice(0, 120)}`;
        }
      } catch (e: any) {
        result.discord.message = `Error jaringan Discord: ${e.message || String(e)}`;
      }
    }

    return result;
  }
}

export const notificationService = new NotificationService();
