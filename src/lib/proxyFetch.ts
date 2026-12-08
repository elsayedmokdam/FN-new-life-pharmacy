import { NextResponse } from "next/server";

const DEFAULT_PROXY_TIMEOUT_MS = 30_000;

/**
 * Hardened server-side fetch wrapper for Next.js API proxy routes:
 * - Enforces an AbortController timeout (default 30s) so hung backend calls never tie up Next.js workers
 * - Catches transport/timeout errors and returns clean 504/502 JSON responses instead of unhandled 500 crashes
 */
export async function proxyFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_PROXY_TIMEOUT_MS,
): Promise<{ res: Response; errorResponse?: undefined } | { res?: undefined; errorResponse: NextResponse }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      cache: init.cache ?? "no-store",
      signal: init.signal ?? controller.signal,
    });
    return { res };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return {
      errorResponse: NextResponse.json(
        {
          message: isTimeout
            ? "Upstream service timed out"
            : "Upstream service unavailable",
        },
        { status: isTimeout ? 504 : 502 },
      ),
    };
  } finally {
    clearTimeout(timer);
  }
}
