import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash('admin123', 10);
  const cashierPassword = await bcrypt.hash('kasir123', 10);

  // Users
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password: adminPassword,
      role: 'admin',
    },
  });

  const cashier = await prisma.user.upsert({
    where: { username: 'kasir1' },
    update: {},
    create: {
      username: 'kasir1',
      password: cashierPassword,
      role: 'cashier',
    },
  });

  console.log('Seed users created.');

  const menuData = [
    { name: 'Soto Bening Daging sapi', categoryName: 'Makanan', price: 15000, stock: 100 },
    { name: 'Soto Bening Daging Ayam', categoryName: 'Makanan', price: 12000, stock: 100 },
    { name: 'Es Teh Manis', categoryName: 'Minuman', price: 5000, stock: 200 },
    { name: 'Es Jeruk', categoryName: 'Minuman', price: 6000, stock: 200 },
    { name: 'Sate Usus', categoryName: 'Tambahan', price: 2000, stock: 50 },
    { name: 'Tempe Mendoan', categoryName: 'Tambahan', price: 1500, stock: 50 },
  ];

  for (const m of menuData) {
    await prisma.menu.create({ data: m });
  }

  console.log('Seed menus created:', menuData.length);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
