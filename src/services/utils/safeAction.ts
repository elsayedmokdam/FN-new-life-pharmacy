"use client";

import { networkMonitor } from "@/lib/networkMonitor";
import {
  classifyHttpError,
  type HttpErrorShape,
  type HttpResult,
} from "./httpError";

/**
 * Executes a Next.js Server Action safely from a Client Component.
 *
 * Why this is needed:
 * In Next.js App Router, calling a Server Action while the browser is offline throws a
 * client-side `TypeError: Failed to fetch` before server-side `http.ts` runs.
 * `safeAction` catches Hop 1 transport exceptions, converts them into typed
 * `{ ok: false, error: { status: 0, kind: "network" } }`, and coordinates with the
 * centralized `networkMonitor` without ever auto-retrying mutations.
 */
export async function safeAction<T>(
  actionCall: () => Promise<HttpResult<T>>,
): Promise<HttpResult<T>> {
  try {
    const res = await actionCall();
    if (res.ok) {
      networkMonitor.reportRequestSuccess();
      return res;
    }

    const kind = classifyHttpError(res.error);
    const enrichedError: HttpErrorShape = {
      ...res.error,
      kind,
    };
    if (kind === "network" || kind === "timeout") {
      networkMonitor.reportRequestFailure(kind);
    }
    return { ok: false, error: enrichedError };
  } catch (err: unknown) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Network connection unavailable";
    networkMonitor.reportRequestFailure("network");
    return {
      ok: false,
      error: {
        status: 0,
        kind: "network",
        message,
      },
    };
  }
}
