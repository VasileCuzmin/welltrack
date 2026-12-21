import { PrismaClient } from '@prisma/client';
import { seedDefaults } from './defaults';

const prisma = new PrismaClient();

seedDefaults(prisma)
  .then(({ symptoms, habits }) => console.log(`Seeded ${symptoms} symptoms and ${habits} habits`))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
