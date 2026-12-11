import { Router } from "express";
import { requireStringFields } from "../middleware/validate.js";
import { login, register } from "../services/auth.js";

export const authRouter = Router();

authRouter.post(
  "/register",
  requireStringFields("name", "email", "password"),
  async (req, res) => {
    const { name, email, password } = req.body as Record<string, string>;
    const data = await register({ name, email, password });
    res.status(201).json({ data, message: "Registered successfully" });
  },
);

authRouter.post(
  "/login",
  requireStringFields("email", "password"),
  async (req, res) => {
    const { email, password } = req.body as Record<string, string>;
    const data = await login({ email, password });
    res.status(200).json({ data });
  },
);
