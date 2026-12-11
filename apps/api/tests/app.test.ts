import { describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";
import { createApp } from "../src/app.js";
import { errorHandler, HttpError } from "../src/middleware/errorHandler.js";

const app = createApp();

describe("error handling and response shape", () => {
  it("returns 404 { error } for an unknown route", async () => {
    const res = await request(app).get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found" });
  });

  it("returns 400 { error } for a malformed JSON body", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": "a@b.c",');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });
  });

  it("returns HttpError status, message and details", async () => {
    const testApp = express();
    testApp.get("/fail", () => {
      throw new HttpError(422, "Nope", { reason: "test" });
    });
    testApp.use(errorHandler);

    const res = await request(testApp).get("/fail");

    expect(res.status).toBe(422);
    expect(res.body).toEqual({ error: "Nope", details: { reason: "test" } });
  });

  it("hides unexpected errors behind a generic 500", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const testApp = express();
    testApp.get("/crash", () => {
      throw new Error("secret internal detail");
    });
    testApp.use(errorHandler);

    const res = await request(testApp).get("/crash");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
    expect(JSON.stringify(res.body)).not.toContain("secret");
    consoleError.mockRestore();
  });

  it("forwards rejected async handlers to the error handler", async () => {
    const testApp = express();
    testApp.get("/async", async () => {
      throw new HttpError(409, "Async conflict");
    });
    testApp.use(errorHandler);

    const res = await request(testApp).get("/async");

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "Async conflict" });
  });
});
