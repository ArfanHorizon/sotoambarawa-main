# Analisis Sistem POS & Toko Online Soto Ambarawa

Dokumen ini berisi analisis mendalam tentang arsitektur sistem, skema database, antarmuka pemrograman aplikasi (API), serta aplikasi frontend (admin dan mobile/POS) dari proyek **Soto Ambarawa**.

---

## 1. Arsitektur Umum

Sistem Soto Ambarawa dibagi menjadi tiga bagian utama:
1. **Backend Service (`backend/`)**: Web API server berbasis Node.js, Express, TypeScript, dan Prisma ORM dengan database PostgreSQL (dihosting di Supabase).
2. **Frontend Admin (`frontend-admin/`)**: Dasbor berbasis web untuk pemilik dan admin guna mengelola menu, melacak keuangan (pengeluaran/pendapatan), mengelola akun kasir/user, dan memantau analitik performa restoran.
3. **Frontend Mobile POS (`frontend-mobile/`)**: Aplikasi web responsif khusus perangkat tablet/ponsel pintar untuk kasir (mencatat transaksi kasir secara langsung) dan bagi pelanggan (melakukan pemesanan mandiri nirsentuh/contactless menggunakan kode QR).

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

    subgraph Database & Layanan Pihak Ketiga
        SupabaseDB[(PostgreSQL di Supabase)]
        TelegramBot[Telegram Bot API]
        DiscordWebhook[Discord Webhook API]
      end

    AdminDashboard -->|HTTP & Token Auth| ExpressAPI
    MobilePOS -->|HTTP & Token Auth| ExpressAPI
    OnlineStore -->|HTTP Public Orders| ExpressAPI
    ExpressAPI --> PrismaORM
    PrismaORM --> SupabaseDB
    ExpressAPI --> NotifService
    NotifService -->|SSE Stream| AdminDashboard
    NotifService -->|SSE Stream| MobilePOS
    NotifService -->|HTTP Push| TelegramBot
    NotifService -->|HTTP Push| DiscordWebhook
```

---

## 2. Struktur Database (Prisma Schema)

Database menggunakan database relasional PostgreSQL. Skema diatur di [schema.prisma](file:///c:/Users/Gondrong/Downloads/sotoambarawa-main/sotoambarawa-main/backend/prisma/schema.prisma) dengan entitas berikut:

*   **`User`**: Data kredensial pengguna kasir/admin. Kolom: `id_user`, `username`, `password` (terenkripsi bcrypt), `role` (`admin` / `cashier`), `createdAt`, `updatedAt`.
*   **`Category`**: Pengelompokan menu masakan (contoh: Soto, Minuman, Sate). Kolom: `id_category`, `name` (unik), `order` (untuk pengurutan visual), `createdAt`.
*   **`Menu`**: Produk yang dijual. Menyimpan berbagai variasi harga (`price`, `priceTakeaway`, `priceDelivery`, `priceDineIn`), pelacakan stok (`trackStock`, `stock`, `minStock`), gambar produk (`image`), dan deskripsi (`description`).
*   **`StockLog`**: Log histori perubahan stok. Menyimpan tipe perubahan seperti `Penambahan`, `Pengurangan`, `Hitung Ulang`, `Penjualan`, atau `Stok Awal` lengkap dengan jumlah perubahan dan catatan perubahan.
*   **`StockAlert`**: Catatan pengiriman peringatan stok rendah.
*   **`Setting`**: Konfigurasi sistem dinamis dalam format Key-Value (contoh: email pemilik, nomor WhatsApp, API telegram, webhook Discord).
*   **`Transaction`**: Induk data transaksi penjualan. Menyimpan informasi seperti `orderNo`, `orderType` (`dine-in`, `takeaway`, `contactless`), `paymentType` (`cash`, `cashless`, `pending`, `refund`), `totalAmount`, status (`pending`, `confirmed`, `completed`, `cancelled`), `queueNo`, dan detail kasir.
*   **`TransactionItem`**: Relasi menu-menu yang terjual di dalam satu transaksi (menyimpan salinan nama menu, kuantitas, dan harga saat transaksi agar tidak berubah bila harga menu diperbarui).
*   **`Customer`**: Database riwayat pelanggan restoran.
*   **`Expense`**: Catatan pengeluaran operasional warung soto.

---

## 3. Analisis Backend & Layanan Notifikasi

### Layanan Notifikasi (`notificationService.ts`)
Salah satu keunggulan utama sistem ini adalah modul notifikasinya yang mendukung multi-channel secara realtime:
1.  **Server-Sent Events (SSE)**: Digunakan untuk mem-push notifikasi instan ke frontend kasir dan dasbor admin tanpa pooling HTTP berulang. Saat ada pemesanan online baru atau stok produk kritis, event akan langsung ter-broadcast ke semua koneksi SSE yang aktif di endpoint `/api/alerts/stream`.
2.  **Telegram Integration**: Mengirimkan notifikasi kaya format HTML ke Telegram Owner/Grup Staff saat stok rendah/habis atau saat ada pesanan online contactless baru masuk.
3.  **Discord Integration**: Mengirimkan pesan Webhook dengan tampilan *Rich Embed card* berwarna dinamis sesuai level kekritisan stok (kuning untuk stok tipis, merah untuk habis/minus, dan hijau untuk pesanan online baru).
4.  **Anti-Spam Filter**: Menggunakan pengecekan ke database `StockAlert` untuk mencegah pengiriman notifikasi bertubi-tubi pada produk yang sama dalam kurun waktu kurang dari 1 jam.

### Alur Endpoint Utama
*   **Transaksi POS (`POST /api/transactions`)**:
    *   Berjalan dalam Prisma database transaction secara atomik.
    *   Secara otomatis menghitung nomor antrean harian (`queueNo`).
    *   Membuat kode transaksi terformat `TRX-DDMMYY[id]`.
    *   Mengurangi stok menu bersangkutan secara otomatis (jika menu diset `trackStock: true`) dan mencatat histori log perubahan ke tabel `StockLog`.
    *   Mengevaluasi stok akhir. Jika stok $\le 5$, langsung mengirimkan notifikasi *Low Stock*. Jika stok $\le 0$, mengirimkan notifikasi *Out of Stock*.
*   **Pemesanan Online (`POST /api/online-order`)**:
    *   Digunakan oleh pelanggan luar secara mandiri (tanpa auth token).
    *   Membuat transaksi baru berstatus `pending` dengan awalan nomor order `ONL-DDMMYY[id]`.
    *   Membroadcast event `NEW_ONLINE_ORDER` ke SSE, Telegram, dan Discord agar kasir segera merespons pesanan tersebut.
*   **Konfirmasi Status Pemesanan (`PUT /api/transactions/:id/status`)**:
    *   Kasir memproses pemesanan pending dari Toko Online.
    *   Saat status diubah menjadi `completed`, sistem baru akan memotong stok fisik secara otomatis dan memicu notifikasi jika stok menipis.

---

## 4. Analisis Antarmuka Pengguna (Frontend)

### A. Dashboard Admin (`frontend-admin/`)
*   **Teknologi**: React 19, Vite, TypeScript, Lucide Icons, Recharts untuk visualisasi data analitik.
*   **Fitur**:
    *   **Dashboard Utama**: Statistik ringkasan total penjualan harian/bulanan, grafik pendapatan vs pengeluaran menggunakan Recharts, serta daftar transaksi terbaru.
    *   **Menu Management**: Pengeditan menu makanan (menambah produk baru, mengganti kategori, mengatur harga per jenis order, mengunggah URL gambar, mengaktifkan manajemen stok, dan re-ordering posisi kategori menu dengan drag-and-drop).
    *   **Transaction & Refund**: Histori transaksi, filter pencarian berdasarkan status transaksi, dan fitur **Refund** sekali klik yang otomatis mengembalikan jumlah stok menu terpotong.
    *   **Expenses**: Pencatatan pengeluaran harian operasional restoran.
    *   **Customer & User Management**: Pengelolaan data pelanggan dan kontrol hak akses kasir/admin.
    *   **System Settings**: Input Telegram Bot Token, Chat ID Telegram, Webhook URL Discord, dan nomor kontak pemilik restoran.

### B. Mobile POS & Toko Online (`frontend-mobile/`)
*   **Teknologi**: React 19, React Router DOM, Vite, Tailwind CSS v4, Lucide Icons.
*   **Fitur**:
    *   **Antarmuka Kasir POS**: Tata letak yang dioptimalkan untuk responsivitas layar tablet atau HP. Menampilkan katalog menu per kategori, modul keranjang pesanan, kalkulator kembalian instan, dan *popup share receipt* yang menghasilkan gambar bukti transaksi untuk dikirim via WhatsApp.
    *   **Online Order Dashboard**: Halaman monitoring bagi kasir untuk menyetujui (`confirmed`), menyelesaikan (`completed`), atau menolak (`cancelled`) pesanan online contactless pelanggan.
    *   **Toko Online Mandiri (Contactless Order)**: Antarmuka ramah pelanggan di mana mereka bisa memilih menu, memasukkan detail jenis pemesanan (Makan di tempat/Bungkus), nama, dan catatan tambahan, lalu mengirim order langsung ke sistem POS kasir.

---

## 5. Evaluasi Sistem & Temuan Kekurangan (Gaps & Bugs)

Berdasarkan analisis kode sumber secara mendalam, berikut adalah daftar kelemahan, bug fungsional, isu keamanan, dan celah arsitektur yang perlu diperbaiki:

### A. Bug Fungsional & API Mismatch (Kritis)

1.  **Tab Pengaturan Admin Rusak (Runtime Error)**
    *   **Lokasi**: `backend/src/index.ts` dan `frontend-admin/pages/SettingsPage.tsx`
    *   **Penyebab**: Di backend, ada dua route duplikat untuk `GET /api/settings`. Route pertama mengembalikan format objek JSON (`{ key: value }`), sementara route kedua mengembalikan array objek (`[{ key, value }]`). Karena Express memproses route dari atas ke bawah, route pertama yang akan selalu tereksekusi. Namun, frontend-admin di `SettingsPage.tsx` melakukan kueri ke endpoint tersebut dan berasumsi datanya berbentuk array dengan memanggil `data.forEach((s: any) => ... )`.
    *   **Dampak**: Menyebabkan JavaScript runtime error `data.forEach is not a function` pada konsol browser, sehingga halaman pengaturan di admin panel gagal memuat data/kosong.

2.  **Abaikan Pengaturan Notifikasi dari Database (Settings Bypass)**
    *   **Lokasi**: `backend/src/services/notificationService.ts`
    *   **Penyebab**: Fungsi `sendLowStockAlert`, `sendOutOfStockAlert`, dan `sendNewOnlineOrderAlert` hanya mengambil kredensial API Telegram dan Discord langsung dari `process.env`. Meskipun pemilik restoran dapat memperbarui token ini melalui menu **Pengaturan Toko** di admin dashboard (yang menyimpannya ke tabel `Setting` di database), sistem notifikasi tidak pernah mengambil data dari database tersebut.
    *   **Dampak**: Pengaturan bot Telegram/Discord yang diubah pengguna di UI Admin menjadi tidak berfungsi, notifikasi hanya akan bekerja jika token di-hardcode di file `.env` server.

3.  **Hardcoded API URL di Toko Online**
    *   **Lokasi**: `frontend-mobile/src/pages/OnlineStore.jsx`
    *   **Penyebab**: Variabel `API` di-hardcode dengan nilai `http://localhost:3001`.
    *   **Dampak**: Saat sistem dideploy dan pelanggan mengakses menu pemesanan online dari smartphone mereka (misal melalui IP lokal `192.168.x.x` atau domain publik), aplikasi akan gagal memuat menu dan memproses pemesanan karena mencoba mengirim request HTTP ke `localhost` (yaitu perangkat smartphone pelanggan itu sendiri).

### B. Isu Konkurensi & Integritas Data (Race Condition)

1.  **Race Condition pada Pengurangan/Penambahan Stok**
    *   **Lokasi**: `backend/src/index.ts` (pada transaksi baru, pembaruan status pesanan online, dan proses refund)
    *   **Penyebab**: Operasi pengurangan stok dilakukan dengan cara membaca nilai stok saat ini dari database ke memori aplikasi Express (`menu.stock`), menghitung nilai baru di memori (`newStock = menu.stock - qty`), kemudian melakukan operasi pembaruan ke database (`tx.menu.update`).
    *   **Dampak**: Jika ada dua kasir mencatat transaksi secara bersamaan atau ada pesanan online yang diselesaikan secara bersamaan, akan terjadi *read-modify-write race condition*. Nilai stok akhir akan salah (pengurangan dari salah satu transaksi akan tertimpa dan hilang).
    *   **Rekomendasi**: Gunakan operasi atomik bawaan Prisma ORM seperti `{ decrement: qty }` untuk pemotongan stok dan `{ increment: qty }` untuk refund agar kalkulasi dilakukan langsung di level database PostgreSQL secara aman.

### C. Struktur Database & CRM (Customer Relationship Management)

1.  **Duplikasi Data Pelanggan secara Massal**
    *   **Lokasi**: `backend/src/index.ts` (endpoint `POST /api/online-order`)
    *   **Penyebab**: Setiap kali ada pesanan online baru, sistem secara otomatis membuat baris baru di tabel `Customer` tanpa memverifikasi apakah nomor telepon pelanggan tersebut sudah terdaftar di sistem.
    *   **Dampak**: Database pelanggan akan dipenuhi data duplikat yang sama. Hal ini merusak fungsi tabel `Customer` sebagai basis data CRM, karena admin tidak dapat menganalisis loyalitas pelanggan atau melacak histori transaksi per pelanggan unik secara akurat.
    *   **Rekomendasi**: Lakukan pencarian berdasarkan nomor telepon terlebih dahulu. Jika sudah ada, perbarui informasi profilnya; jika belum ada, buat entitas pelanggan baru (konsep *upsert*).

2.  **Ketiadaan Relasi Kunci Asing (Foreign Key) pada Item Transaksi**
    *   **Lokasi**: `backend/prisma/schema.prisma` (model `TransactionItem`)
    *   **Penyebab**: Tabel `TransactionItem` hanya menyimpan nama menu dalam format string (`menuName`) tanpa menyimpan `id_menu` atau mendefinisikan relasi kunci asing ke tabel `Menu`.
    *   **Dampak**: Hubungan relasional antar entitas terputus. Sistem tidak dapat melakukan analisis penjualan produk terlaris secara optimal menggunakan relasi database (harus mencocokkan string nama produk yang rawan typo atau berubah jika menu diedit).

### D. Keamanan & Pembatasan Hak Akses (Security Gaps)

1.  **Celah Akses Laporan Keuangan (Sales Report Privilege)**
    *   **Lokasi**: `backend/src/index.ts` (endpoint `GET /api/reports/sales`)
    *   **Penyebab**: Endpoint laporan penjualan hanya diproteksi dengan middleware `authenticateToken`, namun tidak memverifikasi peran pengguna (`isAdmin`).
    *   **Dampak**: Pengguna dengan akun kasir biasa dapat mengakses endpoint ini langsung (misalnya lewat Postman) untuk melihat total pendapatan kotor dan performa keuangan restoran, yang secara operasional seharusnya bersifat rahasia dan hanya boleh diakses oleh Admin/Pemilik.

2.  **Log Stok Terbuka untuk Publik**
    *   **Lokasi**: `backend/src/index.ts` (endpoint `GET /api/menus/:id_menu/stock-logs`)
    *   **Penyebab**: Endpoint ini tidak diproteksi oleh middleware `authenticateToken`.
    *   **Dampak**: Siapa saja dapat melacak histori penyesuaian stok, pengadaan, dan log penjualan internal produk tanpa perlu login ke sistem POS.

### E. Desain Antarmuka & UX (User Experience)

1.  **Fitur Manajemen Pesanan Online di Admin Masih Kosong (Coming Soon)**
    *   **Lokasi**: `frontend-admin/App.tsx`
    *   **Penyebab**: Sidebar dan Router di dashboard admin mengarahkan menu "Manajemen Pesanan Online" ke komponen placeholder `ComingSoonComponent`.
    *   **Dampak**: Pemilik restoran/Admin tidak dapat memantau secara real-time atau mengelola pesanan online contactless yang masuk dari laptop/PC mereka; pengelolaan pesanan online sepenuhnya dibebankan pada kasir yang memegang tablet/HP POS.

2.  **Anti-Spam Notifikasi Stok Kaku**
    *   **Lokasi**: `backend/src/services/notificationService.ts`
    *   **Penyebab**: Sistem anti-spam membatasi pengiriman notifikasi stok rendah maksimal 1 kali per jam. Namun, aturan ini tidak memperhitungkan jika admin telah melakukan pengadaan stok kembali (restock) dalam waktu kurang dari 1 jam tersebut.
    *   **Dampak**: Jika suatu menu habis, dikirim notifikasi. Admin segera melakukan restock. Tak lama kemudian, menu tersebut diborong habis kembali dalam waktu kurang dari 1 jam. Sistem tidak akan mengirimkan notifikasi habis yang kedua, yang berpotensi menyebabkan kasir tetap menerima pesanan padahal stok fisik di dapur sudah habis lagi.
