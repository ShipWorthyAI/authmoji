import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log(`Start seeding ...`);

  const rootUser = await prisma.user.create({
    data: { tel: '9014861269' },
  });

  await prisma.account.create({
    data: {
      name: 'Authmoji',
      domain: 'app.authmoji.com',
      secret: process.env.AUTHMOJI_SECRET || undefined,
      ownerId: rootUser.id,
    },
  });

  // TODO: seed products and prices

  console.log(`Seeding finished.`);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
