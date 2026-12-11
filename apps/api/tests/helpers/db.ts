import { prisma } from "../../src/prisma/client.js";

/**
 * Deletes all rows the auth/event/booking tests create.
 * Refuses to run unless DATABASE_URL looks like a test database.
 */
export async function resetDatabase(): Promise<void> {
  const url = process.env["DATABASE_URL"] ?? "";
  if (!/test/i.test(url)) {
    throw new Error(
      "Refusing to reset database: DATABASE_URL must point at a test database (its URL must contain 'test'). Set it in apps/api/.env.test.",
    );
  }
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

export { prisma };
