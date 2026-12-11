import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/prisma/client.js";

const ADMIN_EMAIL = "admin@kata.dev";
const ADMIN_PASSWORD = "Admin1234!";
const ADMIN_NAME = "Admin";

async function main(): Promise<void> {
  const existing = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
  });
  if (existing) {
    console.log(`Admin user ${ADMIN_EMAIL} already exists; skipping.`);
    return;
  }

  await prisma.user.create({
    data: {
      email: ADMIN_EMAIL,
      password: await bcrypt.hash(ADMIN_PASSWORD, 10),
      name: ADMIN_NAME,
      role: "ADMIN",
    },
  });
  console.log(`Created admin user ${ADMIN_EMAIL}.`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
