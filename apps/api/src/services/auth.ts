import bcrypt from "bcryptjs";
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import type { AuthResponse, User } from "@repo/types";
import { HttpError } from "../middleware/errorHandler.js";
import { prisma } from "../prisma/client.js";

const BCRYPT_ROUNDS = 10;
const DEFAULT_JWT_EXPIRES_IN = "1h";

export type Role = User["role"];

/** The identity carried in the JWT and attached to authenticated requests. */
export interface AuthUser {
  id: string;
  role: Role;
}

interface TokenPayload {
  sub: string;
  role: Role;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

function getJwtSecret(): string {
  const secret = process.env["JWT_SECRET"];
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
}

function getJwtExpiresIn(): SignOptions["expiresIn"] {
  return (process.env["JWT_EXPIRES_IN"] ??
    DEFAULT_JWT_EXPIRES_IN) as SignOptions["expiresIn"];
}

function toPublicUser(user: {
  id: string;
  name: string;
  email: string;
  role: Role;
}): User {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export function signToken(user: AuthUser): string {
  const payload: TokenPayload = { sub: user.id, role: user.role };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: getJwtExpiresIn() });
}

/**
 * Verifies a JWT and returns the identity it carries.
 * Throws HttpError(401) for expired, malformed or otherwise invalid tokens.
 */
export function verifyToken(token: string): AuthUser {
  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new HttpError(401, "Token expired");
    }
    throw new HttpError(401, "Invalid token");
  }

  if (
    typeof decoded === "string" ||
    typeof decoded.sub !== "string" ||
    (decoded["role"] !== "USER" && decoded["role"] !== "ADMIN")
  ) {
    throw new HttpError(401, "Invalid token");
  }
  return { id: decoded.sub, role: decoded["role"] };
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existing) {
    throw new HttpError(409, "Email is already registered");
  }

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      password: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
    },
  });

  return { token: signToken(user), user: toPublicUser(user) };
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Same response for unknown email and wrong password, to avoid revealing
  // which emails are registered.
  if (!user || !(await bcrypt.compare(input.password, user.password))) {
    throw new HttpError(401, "Invalid email or password");
  }

  return { token: signToken(user), user: toPublicUser(user) };
}
