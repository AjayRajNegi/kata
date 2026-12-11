import type { AuthResponse, User } from "@repo/types";

const TOKEN_KEY = "kata.token";
const USER_KEY = "kata.user";
/** Fired on this tab when the session changes ("storage" covers other tabs). */
const CHANGE_EVENT = "kata:auth-change";

export interface TokenClaims {
  id: string;
  role: User["role"];
  /** Expiry, in seconds since the epoch. */
  exp?: number;
}

export function readToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function readStoredUser(): string | null {
  return window.localStorage.getItem(USER_KEY);
}

export function saveSession({ token, user }: AuthResponse): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeToSession(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/**
 * Reads the claims from a JWT payload without verifying it (the API does
 * that). Returns null for a malformed or expired token.
 */
export function decodeToken(token: string): TokenClaims | null {
  const payload = token.split(".")[1];
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const claims = JSON.parse(window.atob(padded)) as Record<string, unknown>;

    const { sub, role, exp } = claims;
    if (typeof sub !== "string") return null;
    if (role !== "USER" && role !== "ADMIN") return null;
    if (exp !== undefined && typeof exp !== "number") return null;
    if (exp !== undefined && exp * 1000 <= Date.now()) return null;

    return { id: sub, role, exp };
  } catch {
    return null;
  }
}

export function parseStoredUser(json: string | null): User | null {
  if (!json) return null;
  try {
    const user = JSON.parse(json) as Partial<User>;
    return typeof user.id === "string" &&
      typeof user.name === "string" &&
      typeof user.email === "string"
      ? (user as User)
      : null;
  } catch {
    return null;
  }
}
