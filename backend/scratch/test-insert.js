const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const transaction = await prisma.transaction.create({
    data: {
      orderType: 'Makan di tempat',
      paymentType: 'CASH',
      totalAmount: 15000,
      cashierName: 'Owner',
      items: {
        create: [
          { menuName: 'Soto', quantity: 1, price: 15000 }
        ]
      }
    }
  });
  console.log('Created transaction:', transaction.id);
}

main()
  .catch(e => {
    console.error('Error creating transaction:');
    console.error(e);
  })
  .finally(async () => await prisma.$disconnect());
