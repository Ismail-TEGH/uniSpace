// The only place in the frontend that calls the backend (see frontend/CLAUDE.md).
// Import it as: import { apiFetch } from "@/lib/api"
// Call it with a path that starts after /api, for example apiFetch("/healthcheck").
//
// Every backend reply has the same envelope (see api-contract.md):
//   success: { statusCode, data, message, success: true }
//   error:   { statusCode, data: null, message, success: false, error: { code, fields? } }
// apiFetch unwraps `data` once, so pages receive the data directly.
// On an error it throws ApiError. Check error.code in the UI, not the message text.

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || "Request failed");
    this.status = status;
    this.code = body?.error?.code || "UNKNOWN_ERROR";
    this.fields = body?.error?.fields || null;
  }
}

export async function apiFetch(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    credentials: "include", // sends the httpOnly cookies
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new ApiError(res.status, body);
  return body.data;
}
