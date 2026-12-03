import { cookies, headers as getRequestHeaders } from "next/headers";
import {
  classifyHttpError,
  type HttpErrorKind,
  type HttpErrorShape,
  type HttpResult,
} from "./httpError";

export type { HttpErrorKind, HttpErrorShape, HttpResult };
export { classifyHttpError };

export interface HttpConfig {
  successMessage?: string;
  withCredentials?: boolean;
  timeout?: number;
  requiredAuthToken?: boolean;
  token?: string;
  /** "0" = English, "1" = Arabic (maps to BN-new-life-pharmacy LanguageEnum) */
  language?: "0" | "1";
}

const DEFAULT_CONFIG: Required<Omit<HttpConfig, "language">> & {
  language?: "0" | "1";
} = {
  successMessage: "",
  withCredentials: false,
  timeout: 30000,
  requiredAuthToken: false,
  token: "",
};

async function createHeaders(
  options: RequestInit,
  config: typeof DEFAULT_CONFIG,
): Promise<Headers> {
  const headers = new Headers(options.headers || {});

  // Content-Type (never set for FormData: fetch must generate the multipart boundary)
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  if (isFormData) {
    headers.delete("Content-Type");
  } else if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  // BN-new-life-pharmacy strictly validates Accept-Language as "0" (EN) or "1" (AR).
  const cookieLocale = (await cookies()).get("locale")?.value;
  headers.set(
    "Accept-Language",
    config.language ?? (cookieLocale === "en" ? "0" : "1"),
  );

  // Auth Token => `Authorization: Bearer <sessionToken>`
  if (
    config.requiredAuthToken &&
    config.token &&
    !headers.has("Authorization")
  ) {
    headers.set("Authorization", `Bearer ${config.token}`);
  }

  const requestHeaders = await getRequestHeaders();
  const forwardedIp =
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip")?.trim();
  if (forwardedIp && !headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", forwardedIp);
  }

  return headers;
}

async function parseResponse<T>(res: Response): Promise<T> {
  try {
    return await res.json();
  } catch {
    return {} as T;
  }
}

const STATUS_MESSAGES: Record<number, string> = {
  400: "Bad request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not found",
  409: "Conflict",
  413: "Payload too large",
  422: "Validation error",
  429: "Too many requests, please try again later",
  500: "Server error",
};

function buildError(err: any, res?: Response, data?: any): HttpErrorShape {
  if (err?.name === "AbortError") {
    return { message: "Request timeout", status: 408, kind: "timeout" };
  }

  if (res) {
    const issues: string[] | undefined = Array.isArray(data?.issues)
      ? data.issues.filter((i: unknown) => typeof i === "string")
      : undefined;

    const status = res.status;
    return {
      message:
        data?.message || STATUS_MESSAGES[status] || "Something went wrong",
      status,
      kind: classifyHttpError({ status, message: "" }),
      issues: issues?.length ? issues : undefined,
      data,
      statusText: res.statusText,
    };
  }

  return {
    message: err?.message || "Network error",
    status: 0,
    kind: "network",
  };
}

export async function http<T = any>(
  url: string,
  options: RequestInit = {},
  config: HttpConfig = {},
): Promise<HttpResult<T>> {
  const merged = { ...DEFAULT_CONFIG, ...config };

  if (merged.requiredAuthToken && !merged.token) {
    return {
      ok: false,
      error: { message: "Please sign in to continue", status: 401 },
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), merged.timeout);

  try {
    const headers = await createHeaders(options, merged);

    const res = await fetch(url, {
      cache: "no-store",
      ...options,
      headers,
      signal: controller.signal,
      credentials: merged.withCredentials ? "include" : "same-origin",
    });

    const data = await parseResponse<T>(res);

    clearTimeout(timeoutId);

    if (!res.ok) {
      return {
        ok: false,
        error: buildError(null, res, data),
      };
    }

    return {
      ok: true,
      data,
    };
  } catch (err) {
    clearTimeout(timeoutId);

    return {
      ok: false,
      error: buildError(err),
    };
  }
}

const serializeBody = (data?: unknown): BodyInit | undefined => {
  if (data === undefined) return undefined;
  if (typeof FormData !== "undefined" && data instanceof FormData) {
    return data;
  }
  return JSON.stringify(data);
};

export const httpClient = {
  get: <T>(url: string, config?: HttpConfig) =>
    http<T>(url, { method: "GET" }, config),

  post: <T>(url: string, data?: unknown, config?: HttpConfig) =>
    http<T>(url, { method: "POST", body: serializeBody(data) }, config),

  put: <T>(url: string, data?: unknown, config?: HttpConfig) =>
    http<T>(url, { method: "PUT", body: serializeBody(data) }, config),

  patch: <T>(url: string, data?: unknown, config?: HttpConfig) =>
    http<T>(url, { method: "PATCH", body: serializeBody(data) }, config),

  delete: <T>(url: string, config?: HttpConfig) =>
    http<T>(url, { method: "DELETE" }, config),

  /** multipart/form-data upload (POST) */
  postForm: <T>(url: string, form: FormData, config?: HttpConfig) =>
    http<T>(url, { method: "POST", body: form }, config),

  /** multipart/form-data upload (PATCH) */
  patchForm: <T>(url: string, form: FormData, config?: HttpConfig) =>
    http<T>(url, { method: "PATCH", body: form }, config),
};
