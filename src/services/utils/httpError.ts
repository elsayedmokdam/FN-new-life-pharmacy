export type HttpErrorKind =
  | "network"
  | "timeout"
  | "auth"
  | "http_4xx"
  | "http_5xx";

export interface HttpErrorShape {
  message: string;
  status: number;
  kind?: HttpErrorKind;
  /** Validation messages sent by the API in `issues` */
  issues?: string[];
  data?: unknown;
  statusText?: string;
}

export type HttpResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: HttpErrorShape };

/**
 * Classifies an HTTP/transport error cleanly:
 * - status 0 -> "network" (transport / disconnection)
 * - status 408 -> "timeout" (possible unstable connection)
 * - status 401 / 403 -> "auth" (never suppressed; preserves auth/permission behavior)
 * - status 4xx -> "http_4xx" (business/validation error; never suppressed)
 * - status 5xx -> "http_5xx" (server error; never auto-classified as offline)
 */
export function classifyHttpError(
  error: Pick<HttpErrorShape, "status" | "kind" | "message">,
): HttpErrorKind {
  if (error.kind) return error.kind;
  if (error.status === 0) return "network";
  if (error.status === 408) return "timeout";
  if (error.status === 401 || error.status === 403) return "auth";
  if (error.status >= 400 && error.status < 500) return "http_4xx";
  if (error.status >= 500) return "http_5xx";
  return "network";
}

export function isConnectivityError(
  error: Pick<HttpErrorShape, "status" | "kind" | "message">,
): boolean {
  const kind = classifyHttpError(error);
  return kind === "network" || kind === "timeout";
}
