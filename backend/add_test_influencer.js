const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  // Add a few test influencers
  const influencer1 = await prisma.influencer.create({
    data: {
      name: 'Sarah Johnson',
      isActive: true,
    },
  });

  const influencer2 = await prisma.influencer.create({
    data: {
      name: 'Mark Thompson',
      isActive: true,
    },
  });

  const influencer3 = await prisma.influencer.create({
    data: {
      name: 'Emily Rodriguez',
      isActive: true,
    },
  });

  console.log('✅ Created test influencers:');
  console.log('  -', influencer1.name);
  console.log('  -', influencer2.name);
  console.log('  -', influencer3.name);
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
