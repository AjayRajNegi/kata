import { signToken } from "../../src/services/auth.js";
import { prisma } from "./db.js";

/** Creates a user directly in the database and returns a valid bearer token. */
export async function createUserWithToken(
  role: "USER" | "ADMIN",
  email = `${role.toLowerCase()}-${Date.now()}-${Math.random()}@example.com`,
): Promise<{ id: string; token: string }> {
  const user = await prisma.user.create({
    data: { email, name: `${role} user`, password: "not-a-real-hash", role },
  });
  return { id: user.id, token: signToken({ id: user.id, role: user.role }) };
}
