const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const transactions = await prisma.transaction.findMany({
    include: { items: true },
    take: 5,
    orderBy: { createdAt: 'desc' },
    select: { id: true, orderNo: true, createdAt: true }
  });
  console.log(JSON.stringify(transactions, null, 2));
}

main()
  .catch(e => console.error(e))
  .finally(async () => await prisma.$disconnect());
