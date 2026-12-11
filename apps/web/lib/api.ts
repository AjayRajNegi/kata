import { toast } from "sonner";
import { clearSession } from "@/lib/auth-storage";

/** Error thrown for any non-2xx API response, carrying the `{ error, details }` body. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
    /** True when a signed-in request got 401 and the session was cleared. */
    public readonly sessionExpired = false,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  token?: string | null;
}

const SESSION_EXPIRED_TOAST = "session-expired";

/**
 * Calls the API (proxied at /api by next.config.js) and returns the `data`
 * field of the `{ data, message? }` success envelope.
 *
 * A 401 on a request that carried a token means the session is no longer
 * valid: the stored session is cleared (protected pages then redirect to
 * /login) and a single "session expired" toast is shown.
 */
export async function apiFetch<T>(
  path: string,
  { method = "GET", body, token }: ApiRequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection.");
  }

  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: string;
    details?: unknown;
  } | null;

  if (!res.ok) {
    const sessionExpired = res.status === 401 && Boolean(token);
    if (sessionExpired) {
      clearSession();
      toast.error("Your session has expired. Please log in again.", {
        id: SESSION_EXPIRED_TOAST,
      });
    }
    throw new ApiError(
      res.status,
      json?.error ?? `Request failed (${res.status})`,
      json?.details,
      sessionExpired,
    );
  }
  return json?.data as T;
}

/** Field names the API reported as invalid (`details.fields`), if any. */
export function invalidFields(err: unknown): string[] {
  if (!(err instanceof ApiError)) return [];
  const fields = (err.details as { fields?: unknown } | undefined)?.fields;
  return Array.isArray(fields)
    ? fields.filter((f): f is string => typeof f === "string")
    : [];
}

/** P2: shows an API error as a toast (skipped when the session-expired toast already showed). */
export function notifyError(err: unknown, fallback: string): void {
  if (err instanceof ApiError && err.sessionExpired) return;
  toast.error(err instanceof ApiError ? err.message : fallback);
}
