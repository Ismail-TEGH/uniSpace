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

// Session handling (UC-02): when a call fails with 401 UNAUTHORIZED, the access cookie has probably
// expired. We call POST /auth/refresh once, then repeat the original call once. If the refresh fails,
// the student is sent to /login. These paths never trigger a refresh: they either run before a session
// exists (login, register, verify, resend) or are the session calls themselves (refresh, logout).
// /auth/me is NOT in this list, so it refreshes like any other call.
const NO_REFRESH_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/verify-otp",
  "/auth/resend-otp",
  "/auth/refresh",
  "/auth/logout",
]);

// Calls that fail together share one refresh, so three parallel 401s send one refresh, not three.
let refreshing = null;

function refreshSession() {
  if (!refreshing) {
    refreshing = request("/auth/refresh", { method: "POST" }).finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

export async function apiFetch(path, options = {}) {
  try {
    return await request(path, options);
  } catch (err) {
    const canRefresh = err instanceof ApiError && err.code === "UNAUTHORIZED" && !NO_REFRESH_PATHS.has(path);
    if (!canRefresh) throw err;

    try {
      await refreshSession();
    } catch (refreshErr) {
      // A real "session over" answer (401 or 403) means log in again. A network error or a server error
      // (5xx, 429) does not: the session may still be fine, so show the original error instead of
      // logging the student out. A full page load (not router.push) also drops any stale page state.
      // api.js is not a component, so it has no router.
      const sessionOver =
        refreshErr instanceof ApiError && (refreshErr.status === 401 || refreshErr.status === 403);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard navigation
      if (sessionOver) window.location.href = "/login";
      throw err;
    }
    return request(path, options); // the one retry: a second 401 is thrown, not refreshed again
  }
}

async function request(path, options = {}) {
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
