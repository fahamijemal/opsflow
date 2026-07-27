import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

/** Local-only credentials — documented for Module 8 smoke tests. */
const DEV_USER_EMAIL = 'admin@dev.local';
const DEV_USER_PASSWORD = 'devpassword';
const DEV_USER_DISPLAY_NAME = 'Dev Admin';

async function main() {
  const passwordHash = await argon2.hash(DEV_USER_PASSWORD, {
    type: argon2.argon2id,
  });

  await prisma.user.upsert({
    where: { email: DEV_USER_EMAIL },
    update: {
      role: 'admin',
      passwordHash,
      displayName: DEV_USER_DISPLAY_NAME,
      isPlatformAdmin: true,
    },
    create: {
      role: 'admin',
      email: DEV_USER_EMAIL,
      passwordHash,
      displayName: DEV_USER_DISPLAY_NAME,
      isPlatformAdmin: true,
    },
  });
  console.log(
    `Seeded user ${DEV_USER_EMAIL} / ${DEV_USER_PASSWORD} (admin)`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
