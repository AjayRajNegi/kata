import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import bcrypt from "bcryptjs";
import express, { type Request, type Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.js";
import { authenticate, requireAdmin } from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { signToken } from "../src/services/auth.js";
import { prisma, resetDatabase } from "./helpers/db.js";

const app = createApp();

const validUser = {
  name: "Jane Doe",
  email: "jane@example.com",
  password: "Secret123!",
};

function jwtSecret(): string {
  return process.env["JWT_SECRET"] as string;
}

/** A minimal app exposing a user route and an admin route behind the middleware. */
function protectedApp() {
  const testApp = express();
  testApp.get("/protected", authenticate, (req: Request, res: Response) => {
    res.json({ data: req.user });
  });
  testApp.get(
    "/admin",
    authenticate,
    requireAdmin,
    (_req: Request, res: Response) => {
      res.json({ data: "ok" });
    },
  );
  testApp.use(errorHandler);
  return testApp;
}

afterAll(async () => {
  await prisma.$disconnect();
});

describe("A1 — POST /api/auth/register", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("registers a user and returns a token plus the public user", async () => {
    const res = await request(app).post("/api/auth/register").send(validUser);

    expect(res.status).toBe(201);
    expect(typeof res.body.data.token).toBe("string");
    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      name: validUser.name,
      email: validUser.email,
      role: "USER",
    });
    expect(res.body.data.user).not.toHaveProperty("password");
  });

  it("stores the password as a bcrypt hash, not plain text", async () => {
    await request(app).post("/api/auth/register").send(validUser);

    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: validUser.email },
    });
    expect(stored.password).not.toBe(validUser.password);
    expect(await bcrypt.compare(validUser.password, stored.password)).toBe(
      true,
    );
  });

  it("rejects a duplicate email with 409", async () => {
    await request(app).post("/api/auth/register").send(validUser);

    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validUser, name: "Someone Else" });

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.user.count()).toBe(1);
  });

  it.each(["name", "email", "password"])(
    "rejects a request missing %s with 400",
    async (field) => {
      const body: Record<string, string> = { ...validUser };
      delete body[field];

      const res = await request(app).post("/api/auth/register").send(body);

      expect(res.status).toBe(400);
      expect(res.body.error).toEqual(expect.any(String));
      expect(res.body.details).toEqual({ fields: [field] });
      expect(await prisma.user.count()).toBe(0);
    },
  );

  it("ignores a role in the body (users cannot self-register as admin)", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validUser, role: "ADMIN" });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe("USER");
    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: validUser.email },
    });
    expect(stored.role).toBe("USER");
  });

  it("rejects non-string fields with 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: 123, email: ["a@b.c"], password: { p: 1 } });

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual({
      fields: ["name", "email", "password"],
    });
  });

  it("rejects blank fields with 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "  ", email: "", password: "" });

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual({
      fields: ["name", "email", "password"],
    });
  });
});

describe("A2 — POST /api/auth/login", () => {
  beforeEach(async () => {
    await resetDatabase();
    await request(app).post("/api/auth/register").send(validUser);
  });

  it("returns a token that identifies the user", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      email: validUser.email,
      role: "USER",
    });

    const payload = jwt.verify(res.body.data.token, jwtSecret()) as JwtPayload;
    expect(payload.sub).toBe(res.body.data.user.id);
    expect(payload["role"]).toBe("USER");
  });

  it("never returns the password hash", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password });

    expect(res.body.data.user).not.toHaveProperty("password");
    expect(JSON.stringify(res.body)).not.toContain("$2");
  });

  it("returns the stored role for an admin", async () => {
    await prisma.user.update({
      where: { email: validUser.email },
      data: { role: "ADMIN" },
    });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password });

    expect(res.body.data.user.role).toBe("ADMIN");
    const payload = jwt.verify(res.body.data.token, jwtSecret()) as JwtPayload;
    expect(payload["role"]).toBe("ADMIN");
  });

  it("rejects a wrong password with 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "wrong-password" });

    expect(res.status).toBe(401);
    expect(res.body.data).toBeUndefined();
    expect(res.body.error).toEqual(expect.any(String));
  });

  it("rejects an unknown email with 401 and the same message", async () => {
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "wrong-password" });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: validUser.password });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error).toBe(wrongPassword.body.error);
  });

  it("rejects missing credentials with 400", async () => {
    const res = await request(app).post("/api/auth/login").send({});

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual({ fields: ["email", "password"] });
  });
});

describe("A3 — authenticate middleware", () => {
  const testApp = protectedApp();

  it("rejects a request without a token", async () => {
    const res = await request(testApp).get("/protected");

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it("rejects a non-Bearer authorization header", async () => {
    const token = signToken({ id: "user-1", role: "USER" });
    const res = await request(testApp)
      .get("/protected")
      .set("Authorization", `Basic ${token}`);

    expect(res.status).toBe(401);
  });

  it("rejects a malformed token", async () => {
    const res = await request(testApp)
      .get("/protected")
      .set("Authorization", "Bearer not-a-jwt");

    expect(res.status).toBe(401);
  });

  it("rejects a token signed with a different secret", async () => {
    const token = jwt.sign({ sub: "user-1", role: "USER" }, "another-secret");
    const res = await request(testApp)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(401);
  });

  it("rejects an expired token", async () => {
    const token = jwt.sign(
      {
        sub: "user-1",
        role: "USER",
        exp: Math.floor(Date.now() / 1000) - 60,
      },
      jwtSecret(),
    );
    const res = await request(testApp)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Token expired");
  });

  it("rejects an empty Bearer token", async () => {
    const res = await request(testApp)
      .get("/protected")
      .set("Authorization", "Bearer ");

    expect(res.status).toBe(401);
  });

  it.each([
    ["no subject", { role: "USER" }],
    ["an unknown role", { sub: "user-1", role: "SUPERUSER" }],
    ["no role", { sub: "user-1" }],
  ])("rejects a correctly signed token with %s", async (_label, payload) => {
    const token = jwt.sign(payload, jwtSecret());
    const res = await request(testApp)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(401);
  });

  it("attaches the user to the request for a valid token", async () => {
    const token = signToken({ id: "user-1", role: "USER" });
    const res = await request(testApp)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id: "user-1", role: "USER" });
  });
});

describe("A4 — requireAdmin middleware", () => {
  const testApp = protectedApp();

  it("rejects a non-admin with 403", async () => {
    const token = signToken({ id: "user-1", role: "USER" });
    const res = await request(testApp)
      .get("/admin")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it("rejects an unauthenticated request with 401", async () => {
    const res = await request(testApp).get("/admin");

    expect(res.status).toBe(401);
  });

  it("allows an admin", async () => {
    const token = signToken({ id: "admin-1", role: "ADMIN" });
    const res = await request(testApp)
      .get("/admin")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toBe("ok");
  });
});
