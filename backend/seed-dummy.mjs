// Dummy data seeder for Soto Bening Ambarawa POS
// Run: node seed-dummy.mjs

const API = 'http://localhost:3001';

const categories = [
  { name: 'Soto' },
  { name: 'Minuman' },
  { name: 'Lauk Pauk' },
  { name: 'Gorengan' },
  { name: 'Paket Hemat' },
  { name: 'Dessert' },
];

const products = [
  // === SOTO ===
  { name: 'Soto Bening Ambarawa', categoryName: 'Soto', price: 15000, priceDineIn: 15000, priceTakeaway: 15000, status: 'active', stock: 50, trackStock: true },
  { name: 'Soto Bening Spesial', categoryName: 'Soto', price: 20000, priceDineIn: 20000, priceTakeaway: 18000, status: 'active', stock: 30, trackStock: true },
  { name: 'Soto Daging Sapi', categoryName: 'Soto', price: 22000, priceDineIn: 22000, priceTakeaway: 20000, status: 'active', stock: 25, trackStock: true },
  { name: 'Soto Ayam Kampung', categoryName: 'Soto', price: 18000, priceDineIn: 18000, priceTakeaway: 17000, status: 'active', stock: 40, trackStock: true },
  { name: 'Soto Babat', categoryName: 'Soto', price: 17000, priceDineIn: 17000, priceTakeaway: 17000, status: 'active', stock: 20, trackStock: true },
  { name: 'Soto Campur', categoryName: 'Soto', price: 19000, priceDineIn: 19000, priceTakeaway: 18000, status: 'active', stock: 15, trackStock: true },
  { name: 'Soto Jeroan', categoryName: 'Soto', price: 16000, priceDineIn: 16000, priceTakeaway: 15000, status: 'active', stock: 10, trackStock: true },
  { name: 'Soto Kulit', categoryName: 'Soto', price: 15000, priceDineIn: 15000, priceTakeaway: 15000, status: 'active', stock: 8, trackStock: true },

  // === MINUMAN ===
  { name: 'Es Teh Manis', categoryName: 'Minuman', price: 4000, priceDineIn: 4000, priceTakeaway: 4000, status: 'active', stock: 100, trackStock: false },
  { name: 'Teh Panas', categoryName: 'Minuman', price: 3000, priceDineIn: 3000, priceTakeaway: 3000, status: 'active', stock: 100, trackStock: false },
  { name: 'Es Jeruk', categoryName: 'Minuman', price: 6000, priceDineIn: 6000, priceTakeaway: 6000, status: 'active', stock: 50, trackStock: false },
  { name: 'Es Teh Tawar', categoryName: 'Minuman', price: 3000, priceDineIn: 3000, priceTakeaway: 3000, status: 'active', stock: 100, trackStock: false },
  { name: 'Air Mineral Botol', categoryName: 'Minuman', price: 4000, priceDineIn: 4000, priceTakeaway: 4000, status: 'active', stock: 60, trackStock: true },
  { name: 'Jus Alpukat', categoryName: 'Minuman', price: 12000, priceDineIn: 12000, priceTakeaway: 11000, status: 'active', stock: 20, trackStock: true },
  { name: 'Es Dawet', categoryName: 'Minuman', price: 8000, priceDineIn: 8000, priceTakeaway: 8000, status: 'active', stock: 30, trackStock: true },
  { name: 'Wedang Jahe', categoryName: 'Minuman', price: 7000, priceDineIn: 7000, priceTakeaway: 7000, status: 'active', stock: 40, trackStock: false },

  // === LAUK PAUK ===
  { name: 'Tempe Goreng', categoryName: 'Lauk Pauk', price: 2000, priceDineIn: 2000, priceTakeaway: 2000, status: 'active', stock: 80, trackStock: true },
  { name: 'Tahu Goreng', categoryName: 'Lauk Pauk', price: 2000, priceDineIn: 2000, priceTakeaway: 2000, status: 'active', stock: 80, trackStock: true },
  { name: 'Telur Ceplok', categoryName: 'Lauk Pauk', price: 5000, priceDineIn: 5000, priceTakeaway: 5000, status: 'active', stock: 30, trackStock: true },
  { name: 'Perkedel Jagung', categoryName: 'Lauk Pauk', price: 4000, priceDineIn: 4000, priceTakeaway: 4000, status: 'active', stock: 25, trackStock: true },
  { name: 'Sate Uritan', categoryName: 'Lauk Pauk', price: 8000, priceDineIn: 8000, priceTakeaway: 8000, status: 'active', stock: 20, trackStock: true },
  { name: 'Empal Daging', categoryName: 'Lauk Pauk', price: 12000, priceDineIn: 12000, priceTakeaway: 12000, status: 'active', stock: 15, trackStock: true },
  { name: 'Ayam Goreng', categoryName: 'Lauk Pauk', price: 15000, priceDineIn: 15000, priceTakeaway: 14000, status: 'active', stock: 20, trackStock: true },

  // === GORENGAN ===
  { name: 'Bakwan Sayur', categoryName: 'Gorengan', price: 1500, priceDineIn: 1500, priceTakeaway: 1500, status: 'active', stock: 100, trackStock: true },
  { name: 'Mendoan', categoryName: 'Gorengan', price: 2000, priceDineIn: 2000, priceTakeaway: 2000, status: 'active', stock: 60, trackStock: true },
  { name: 'Risoles', categoryName: 'Gorengan', price: 3000, priceDineIn: 3000, priceTakeaway: 3000, status: 'active', stock: 40, trackStock: true },
  { name: 'Lumpia Goreng', categoryName: 'Gorengan', price: 2500, priceDineIn: 2500, priceTakeaway: 2500, status: 'active', stock: 50, trackStock: true },
  { name: 'Tahu Isi', categoryName: 'Gorengan', price: 2000, priceDineIn: 2000, priceTakeaway: 2000, status: 'active', stock: 70, trackStock: true },

  // === PAKET HEMAT ===
  { name: 'Paket Soto + Teh', categoryName: 'Paket Hemat', price: 17000, priceDineIn: 17000, priceTakeaway: 16000, status: 'active', stock: 999, trackStock: false },
  { name: 'Paket Soto + Es Jeruk', categoryName: 'Paket Hemat', price: 19000, priceDineIn: 19000, priceTakeaway: 18000, status: 'active', stock: 999, trackStock: false },
  { name: 'Paket Spesial (Soto + Lauk + Minum)', categoryName: 'Paket Hemat', price: 30000, priceDineIn: 30000, priceTakeaway: 28000, status: 'active', stock: 999, trackStock: false },
  { name: 'Paket Sarapan Hemat', categoryName: 'Paket Hemat', price: 14000, priceDineIn: 14000, priceTakeaway: 13000, status: 'active', stock: 999, trackStock: false },

  // === DESSERT ===
  { name: 'Klepon', categoryName: 'Dessert', price: 5000, priceDineIn: 5000, priceTakeaway: 5000, status: 'active', stock: 20, trackStock: true },
  { name: 'Putu Ayu', categoryName: 'Dessert', price: 4000, priceDineIn: 4000, priceTakeaway: 4000, status: 'active', stock: 15, trackStock: true },
  { name: 'Onde-Onde', categoryName: 'Dessert', price: 3000, priceDineIn: 3000, priceTakeaway: 3000, status: 'active', stock: 25, trackStock: true },
  { name: 'Getuk Lindri', categoryName: 'Dessert', price: 3500, priceDineIn: 3500, priceTakeaway: 3500, status: 'active', stock: 20, trackStock: true },
];

async function seed() {
  console.log('🌱 Seeding dummy data for Soto Bening Ambarawa...\n');

  // 1. Create categories
  const categoryMap = {};
  for (const cat of categories) {
    try {
      const res = await fetch(`${API}/api/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cat.name })
      });
      if (res.ok) {
        const data = await res.json();
        categoryMap[cat.name] = data.id_category;
        console.log(`✅ Kategori: ${cat.name} (id: ${data.id_category})`);
      } else {
        // Might already exist – fetch existing
        const getRes = await fetch(`${API}/api/categories`);
        const cats = await getRes.json();
        const existing = cats.find(c => c.name === cat.name);
        if (existing) {
          categoryMap[cat.name] = existing.id_category;
          console.log(`⚠️  Kategori sudah ada: ${cat.name} (id: ${existing.id_category})`);
        }
      }
    } catch (err) {
      console.error(`❌ Gagal buat kategori: ${cat.name}`, err.message);
    }
  }

  // Re-fetch all categories to fill any gaps
  try {
    const getRes = await fetch(`${API}/api/categories`);
    const cats = await getRes.json();
    for (const c of cats) categoryMap[c.name] = c.id_category;
  } catch(e) {}

  console.log('\n📦 Membuat produk...\n');

  // 2. Create products
  let success = 0;
  let skip = 0;
  for (const product of products) {
    const catId = categoryMap[product.categoryName];
    if (!catId) {
      console.warn(`⚠️  Kategori "${product.categoryName}" tidak ditemukan, skip: ${product.name}`);
      skip++;
      continue;
    }

    try {
      const res = await fetch(`${API}/api/menus`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: product.name,
          price: product.price,
          priceDineIn: product.priceDineIn,
          priceTakeaway: product.priceTakeaway,
          priceDelivery: product.priceTakeaway,
          status: product.status,
          stock: product.stock,
          trackStock: product.trackStock,
          id_category: catId,
        })
      });

      if (res.ok) {
        console.log(`✅ ${product.name} — Rp${product.price.toLocaleString('id-ID')}`);
        success++;
      } else {
        const err = await res.json().catch(() => ({}));
        console.warn(`⚠️  Skip (mungkin sudah ada): ${product.name} — ${err.error || res.status}`);
        skip++;
      }
    } catch (err) {
      console.error(`❌ Error: ${product.name}`, err.message);
      skip++;
    }
  }

  console.log(`\n🎉 Selesai! ${success} produk berhasil, ${skip} dilewati.`);
}

seed().catch(console.error);
