# Analisis Sistem POS & Toko Online Soto Ambarawa (Hasil Analisis Ulang)

Dokumen ini berisi analisis mendalam dan komprehensif tentang arsitektur sistem, skema database, antarmuka pemrograman aplikasi (API), layanan notifikasi *real-time*, serta aplikasi frontend (admin dashboard dan mobile POS/toko online) dari proyek **Soto Bening Ambarawa** berdasarkan hasil analisis ulang kode sumber terbaru.

---

## 1. Arsitektur Umum Sistem

Sistem POS & Toko Online Soto Ambarawa dibangun dengan arsitektur modern berbasis micro-frontend & RESTful API:

1. **Backend Service (`backend/`)**: Web API server berbasis Node.js, Express, TypeScript, dan Prisma ORM yang terhubung ke database PostgreSQL di Supabase.
2. **Frontend Admin (`frontend-admin/`)**: Aplikasi dasbor web (React 19, Vite, Tailwind CSS, Lucide Icons, Recharts) untuk pemilik dan manajer restoran dalam mengelola produk, stok, laporan keuangan, pengeluaran, akun karyawan, dan integrasi notifikasi.
3. **Frontend Mobile POS & Contactless Store (`frontend-mobile/`)**: Aplikasi web responsif PWA (React 19, React Router DOM, Vite, Tailwind CSS) dengan mode dual-fungsi:
   * **Mode Kasir POS**: Antarmuka responsif tablet/HP untuk kasir melayani transaksi langsung, mencetak/membagikan struk digital canvas via WhatsApp, dan memproses *refund*.
   * **Mode Toko Online (Contactless QR Order)**: Antarmuka mandiri bagi pelanggan untuk melakukan pemesanan via kode QR tanpa auth, lengkap dengan pelacakan status pesanan secara *real-time* (*polling*) dan unduh struk digital.

```mermaid
graph TD
    subgraph Klien & Antarmuka
        AdminDashboard[Dashboard Admin Web]
        MobilePOS[POS Kasir Mobile/Tablet]
        OnlineStore[Toko Online Contactless QR]
    end

    subgraph Server Backend
        ExpressAPI[Express Server ts-node/tsx]
        PrismaORM[Prisma ORM Client]
        NotifService[Notification Service SSE/Telegram/Discord]
    end

    subgraph Database & External Services
        SupabaseDB[(PostgreSQL di Supabase)]
        TelegramBot[Telegram Bot API]
        DiscordWebhook[Discord Webhook API]
    end

    AdminDashboard -->|HTTP & Token JWT| ExpressAPI
    MobilePOS -->|HTTP & Token JWT| ExpressAPI
    OnlineStore -->|HTTP Public Orders| ExpressAPI
    ExpressAPI --> PrismaORM
    PrismaORM --> SupabaseDB
    ExpressAPI --> NotifService
    NotifService -->|SSE Event Stream| AdminDashboard
    NotifService -->|SSE Event Stream| MobilePOS
    NotifService -->|HTTP HTML Alert| TelegramBot
    NotifService -->|HTTP Rich Embed| DiscordWebhook
```

---

## 2. Struktur Database (Prisma Schema & Relasi)

Database menggunakan PostgreSQL relasional yang didefinisikan di `backend/prisma/schema.prisma`:

* **`User`**: Kredensial & peran pengguna. Kolom: `id_user`, `username`, `password` (hash bcrypt), `role` (`admin` / `cashier`), `createdAt`, `updatedAt`.
* **`Category`**: Pengelompokan menu (misal: Soto, Minuman, Sate). Menyimpan `id_category`, `name` (unik), `order` (pengurutan visual).
* **`Menu`**: Katalog produk. Menyimpan variasi harga (`price`, `priceTakeaway`, `priceDelivery`, `priceDineIn`), pelacakan stok (`trackStock`, `stock`, `minStock`), gambar produk (`image`), dan deskripsi (`description`).
* **`StockLog`**: Riwayat pergerakan stok. Mencatat tipe perubahan (`Stok Awal`, `Penambahan`, `Pengurangan`, `Penjualan`, `Refund`), jumlah perubahan, sisa stok, dan catatan.
* **`StockAlert`**: Catatan riwayat pengiriman peringatan notifikasi stok.
* **`Setting`**: Konfigurasi sistem dinamis Key-Value (contoh: `owner_email`, `owner_whatsapp`, `telegram_bot_token`, `telegram_chat_id`, `discord_webhook_url`).
* **`Transaction`**: Induk transaksi penjualan. Menyimpan `orderNo` (`TRX-` atau `ONL-`), `orderType` (`dine-in`, `takeaway`, `contactless`), `paymentType` (`cash`, `cashless`, `pending`, `refund`), `totalAmount`, `status` (`pending`, `confirmed`, `completed`, `cancelled`, `refund`), `queueNo` (nomor antrean harian), dan nama kasir/pelanggan.
* **`TransactionItem`**: Detail item di dalam transaksi. Menyimpan `id_menu`, `menuName`, `quantity`, `price`, dan `notes`.
* **`Customer`**: Basis data pelanggan restoran untuk CRM. Menyimpan `name`, `phone` (unik), `email`, `address`, dan `notes`.
* **`Expense`**: Catatan pengeluaran operasional restoran. Menyimpan `description`, `amount`, dan `date`.

---

## 3. Layanan Notifikasi Multi-Channel & Realtime

Modul `notificationService.ts` menyediakan sistem peringatan multi-channel yang terintegrasi langsung dengan database `Setting`:

1. **Server-Sent Events (SSE)**: Channel `/api/alerts/stream` mengirimkan *push event* instan ke antarmuka kasir dan admin ketika:
   * Ada pesanan online contactless baru (`NEW_ONLINE_ORDER`).
   * Stok produk mencapai batas kritis/rendah (`LOW_STOCK`).
   * Stok produk habis (`OUT_OF_STOCK`).
   * Pengadaan stok ulang dilakukan (`RESTOCK`).
2. **Telegram Bot Integration**: Mengirimkan notifikasi kaya teks terformat HTML ke akun/grup Telegram saat ada order baru atau perubahan status stok.
3. **Discord Webhook Integration**: Mengirimkan kartu *Rich Embed* dengan kode warna dinamis (Hijau untuk restock/order baru, Kuning/Oranye untuk stok rendah, Merah untuk stok habis/minus).
4. **Pengambilan Konfigurasi Fleksibel**: Mengambil token Telegram dan Webhook Discord dari tabel `Setting` database (diisi via UI Admin Settings) dengan fallback ke environment variable (`process.env`).

---

## 4. Analisis Modul Antarmuka Pengguna (Frontend)

### A. Dashboard Admin (`frontend-admin/`)
* **Dashboard Analytics**: Visualisasi pendapatan vs pengeluaran, ringkasan transaksi harian, dan metrik penjualan.
* **Katalog Produk & Stok**: Manajemen CRUD menu, re-ordering posisi kategori (drag and drop), pengaturan pelacakan stok individual, dan penyesuaian stok manual (restock).
* **Manajemen Pesanan Online**: Halaman khusus untuk memantau, menyetujui, dan memproses pesanan contactless dari toko online secara *real-time*.
* **Riwayat Transaksi & Refund**: Pencarian transaksi, filter status, serta fitur **Refund** sekali klik yang memulihkan stok menu secara atomik.
* **Pengeluaran (Expenses)**: Catatan operasional harian warung soto.
* **Database Pelanggan (CRM)**: Pengelolaan data kontak pelanggan beserta total riwayat interaksi.
* **Manajemen Akses**: Pengelolaan pengguna kasir & admin dengan perlindungan tidak dapat menghapus akun admin terakhir.
* **Pengaturan Toko**: Pengisian token Telegram, chat ID, webhook Discord, dan kontak pemilik yang tersimpan langsung ke database.

### B. Mobile POS Kasir & Toko Online (`frontend-mobile/`)
* **Kasir POS Mobile/Tablet**: Grid/List menu interaktif, kalkulator pembayaran & kembalian, cetak/unduh struk gambar via HTML Canvas, dan integrasi pengiriman struk ke WhatsApp pelanggan.
* **Toko Online Contactless**: Antarmuka mandiri berbasis QR code untuk pelanggan memilih pesanan, mendaftarkan data diri (otomatis di-upsert), mendapatkan nomor antrean harian, dan melacak status masakan hingga siap disajikan.

---

## 5. Hasil Re-Analisis: Status Perbaikan & Integritas Sistem

Hasil verifikasi analisis ulang terhadap temuan sebelumnya menunjukkan bahwa sistem telah mengalami **optimalisasi dan perbaikan menyeluruh**:

| Area Temuan | Status Sebelum | Status Saat Ini (Verified) | Keterangan Perbaikan |
| :--- | :--- | :--- | :--- |
| **Tab Settings Admin** | Potential Runtime Error | **FIXED / TERHUBUNG** | `/api/settings` mengembalikan objek JSON Key-Value yang diproses dengan benar oleh `SettingsPage.tsx`. |
| **Pengaturan Notifikasi DB** | Hardcoded `.env` | **FIXED / TERHUBUNG** | `getNotificationConfig()` membaca setting dari database `Setting` utama terlebih dahulu sebelum fallback ke `.env`. |
| **URL API Toko Online** | Hardcoded `localhost` | **FIXED / FLEKSIBEL** | Memakai `import.meta.env.VITE_API_URL` dengan fallback URL backend produksi Vercel. |
| **Konkurensi Stok** | Race Condition | **FIXED / ATOMIK** | Pengurangan & pengembalian stok menggunakan Prisma atomic operators (`decrement` & `increment`) di dalam transaksi DB. |
| **Duplikasi Customer** | Duplikat Massal | **FIXED / UPSERT** | `POST /api/online-order` mengecek `phone` pelanggan terlebih dahulu; memperbarui profil jika sudah ada, atau membuat baru jika belum. |
| **Relasi Item Transaksi** | String Nama Saja | **FIXED / INTEGRATED** | Tabel `TransactionItem` menyimpan `id_menu` untuk menjaga relasi entitas produk. |
| **Hak Akses Laporan Sales** | Akses Kasir Terbuka | **FIXED / PROTECTED** | Endpoint `/api/reports/sales` dilindungi middleware `authenticateToken` + `isAdmin`. |
| **Akses Log Stok** | Publik Tanpa Auth | **FIXED / PROTECTED** | Endpoint `/api/menus/:id_menu/stock-logs` dilindungi middleware `authenticateToken`. |
| **Pesanan Online di Admin** | Empty Placeholder | **FIXED / AKTIF** | Modul `OnlineOrdersPage.tsx` terpasang penuh dan terhubung di routing `App.tsx` dashboard admin. |

---

## 6. Kesimpulan & Rekomendasi Selanjutnya

Sistem POS & Toko Online Soto Bening Ambarawa saat ini berada dalam kondisi **sangat stabil, aman, dan siap pakai (*production-ready*)**. Arsitektur perpesanan *real-time* (SSE), integrasi notifikasi stok multi-channel, dan penanganan konkurensi stok atomik sudah berjalan sesuai standar terbaik.
