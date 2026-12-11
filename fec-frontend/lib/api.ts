export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api";

export const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  return `${BACKEND_ORIGIN}${url.startsWith("/") ? url : `/${url}`}`;
}

/**
 * Builds a standard HTTPS URL for event ticket QR codes so native phone cameras
 * (iOS Camera, Android Camera, Zalo, etc.) open the web ticket/check-in page
 * directly instead of showing "no app can open this QR code".
 */
export function buildTicketQrUrl(ticketCode: string): string {
  const cleanCode = encodeURIComponent(ticketCode.trim());
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${origin}/checkin/${cleanCode}`;
}

/**
 * Extracts a raw ticket code from a scanned QR payload (URL, legacy FEC-TICKET:, or raw UUID).
 */
export function extractTicketCode(raw: string): string {
  let code = raw.trim();
  if (!code) return "";
  if (code.toUpperCase().startsWith("FEC-TICKET:")) {
    return code.slice("FEC-TICKET:".length).trim();
  }
  const checkinIdx = code.toLowerCase().indexOf("/checkin/");
  if (checkinIdx >= 0) {
    code = code.slice(checkinIdx + "/checkin/".length);
    const qIdx = code.indexOf("?");
    if (qIdx >= 0) code = code.slice(0, qIdx);
    const hIdx = code.indexOf("#");
    if (hIdx >= 0) code = code.slice(0, hIdx);
    code = code.replace(/\/+$/, "").trim();
    try {
      return decodeURIComponent(code);
    } catch {
      return code;
    }
  }
  return code;
}

export interface AuthUser {
  userId: number;
  fullName: string;
  username: string;
  email: string;
  studentId?: string | null;
  phone?: string | null;
  department?: string | null;
  avatarUrl?: string | null;
  role: "ADMIN" | "ORGANIZER" | "MEMBER" | "GUEST" | "PENDING" | string;
  state: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  user: AuthUser;
}

export interface DeepLinkItem {
  materialId: number;
  title: string;
  category?: string;
  topicKey?: string;
  reason?: string;
  url: string;
}

const ACCESS_KEY = "fec_access_token";
const REFRESH_KEY = "fec_refresh_token";
const USER_KEY = "fec_user";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function persistAuth(data: AuthResponse) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_KEY, data.accessToken);
  localStorage.setItem(REFRESH_KEY, data.refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
}

export function clearAuth() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  status?: number;
  isTimeout?: boolean;
  isNetworkError?: boolean;

  constructor(
    message: string,
    opts?: { status?: number; isTimeout?: boolean; isNetworkError?: boolean }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = opts?.status;
    this.isTimeout = opts?.isTimeout;
    this.isNetworkError = opts?.isNetworkError;
  }
}

let lastWarmupAt = 0;
let warmupInFlight: Promise<void> | null = null;

/**
 * Sends a lightweight health ping so Render free-tier wakes up before the user
 * submits a form and stays warm while a tab is actively open.
 */
export function warmUpBackend(force = false): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const now = Date.now();
  if (!force && now - lastWarmupAt < 60_000) {
    return warmupInFlight ?? Promise.resolve();
  }
  if (warmupInFlight) return warmupInFlight;

  lastWarmupAt = now;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  warmupInFlight = fetch(`${API_BASE}/health`, {
    method: "GET",
    cache: "no-store",
    signal: controller.signal,
  })
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      clearTimeout(timer);
      warmupInFlight = null;
    });
  return warmupInFlight;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

let refreshInFlight: Promise<string | null> | null = null;

async function tryRefreshToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  refreshInFlight = (async () => {
    try {
      const res = await fetchWithTimeout(
        `${API_BASE}/auth/refresh`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        },
        20_000
      );
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          clearAuth();
        }
        return null;
      }
      const data = (await res.json()) as AuthResponse;
      persistAuth(data);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

const RETRYABLE_PROXY_STATUSES = new Set([502, 503, 504]);

function isSafeToRetry(method: string, path: string): boolean {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }
  return path === "/auth/login" || path === "/auth/refresh";
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { auth?: boolean; timeoutMs?: number; retries?: number } = {}
): Promise<T> {
  const { auth = true, headers: customHeaders, timeoutMs, retries, ...rest } = options;
  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const method = (rest.method || "GET").toUpperCase();

  const headers = new Headers(customHeaders || {});
  const isFormData = typeof FormData !== "undefined" && rest.body instanceof FormData;
  if (!isFormData && !headers.has("Content-Type") && rest.body) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const safeRetry = isSafeToRetry(method, path);
  const perAttemptTimeout = timeoutMs ?? (safeRetry ? 50_000 : 90_000);
  const maxRetries = retries ?? (safeRetry ? 1 : 0);

  let res: Response | null = null;
  let lastError: ApiError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const candidate = await fetchWithTimeout(url, { ...rest, headers }, perAttemptTimeout);
      if (RETRYABLE_PROXY_STATUSES.has(candidate.status) && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      res = candidate;
      break;
    } catch (err) {
      const externallyAborted = Boolean(rest.signal?.aborted);
      const isTimeout = !externallyAborted && err instanceof DOMException && err.name === "AbortError";
      lastError = isTimeout
        ? new ApiError("Máy chủ phản hồi quá lâu (timeout). Vui lòng thử lại sau giây lát.", {
            isTimeout: true,
          })
        : new ApiError(
            "Không thể kết nối tới máy chủ Backend. Máy chủ có thể đang khởi động lại, vui lòng thử lại sau giây lát.",
            { isNetworkError: true }
          );

      if (externallyAborted || attempt >= maxRetries) {
        throw lastError;
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  if (!res) {
    throw (
      lastError ??
      new ApiError("Máy chủ phản hồi quá lâu (timeout). Vui lòng thử lại sau giây lát.", {
        isTimeout: true,
      })
    );
  }

  if (res.status === 401 && auth && getRefreshToken()) {
    const newToken = await tryRefreshToken();
    if (newToken) {
      headers.set("Authorization", `Bearer ${newToken}`);
      try {
        res = await fetchWithTimeout(url, { ...rest, headers }, perAttemptTimeout);
      } catch (err) {
        const isTimeout = err instanceof DOMException && err.name === "AbortError";
        throw new ApiError(
          isTimeout
            ? "Máy chủ phản hồi quá lâu (timeout). Vui lòng thử lại sau giây lát."
            : "Không thể kết nối tới máy chủ Backend. Vui lòng thử lại sau giây lát.",
          { isTimeout, isNetworkError: !isTimeout }
        );
      }
    }
  }

  if (!res.ok) {
    let message = `Yêu cầu thất bại (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody && errBody.message) {
        message = errBody.message;
      } else if (errBody && errBody.error) {
        message = `${errBody.error} (${res.status})`;
      }
    } catch {
      // ignore parse failure
    }
    throw new ApiError(message, { status: res.status });
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}
