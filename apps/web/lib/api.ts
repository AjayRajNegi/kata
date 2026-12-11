/** Error thrown for any non-2xx API response, carrying the `{ error, details }` body. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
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

/**
 * Calls the API (proxied at /api by next.config.js) and returns the `data`
 * field of the `{ data, message? }` success envelope.
 */
export async function apiFetch<T>(
  path: string,
  { method = "GET", body, token }: ApiRequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: string;
    details?: unknown;
  } | null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      json?.error ?? `Request failed (${res.status})`,
      json?.details,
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
