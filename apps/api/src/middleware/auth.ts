import type { NextFunction, Request, Response } from "express";
import { verifyToken, type AuthUser } from "../services/auth.js";
import { HttpError } from "./errorHandler.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const BEARER_PREFIX = "Bearer ";

/** A3: requires a valid `Authorization: Bearer <jwt>` header and attaches `req.user`. */
export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith(BEARER_PREFIX)) {
    next(new HttpError(401, "Authentication required"));
    return;
  }

  const token = header.slice(BEARER_PREFIX.length).trim();
  if (!token) {
    next(new HttpError(401, "Authentication required"));
    return;
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/** A4: allows only admins. Must run after `authenticate`. */
export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(new HttpError(401, "Authentication required"));
    return;
  }
  if (req.user.role !== "ADMIN") {
    next(new HttpError(403, "Admin access required"));
    return;
  }
  next();
}
