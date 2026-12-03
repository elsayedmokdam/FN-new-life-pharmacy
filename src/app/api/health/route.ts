import { NextResponse } from "next/server";
import { BASE_URL } from "@/services/config";

export const dynamic = "force-dynamic";

const PROBE_TIMEOUT_MS = 4000;

/**
 * Lightweight same-origin connectivity probe.
 * Distinguishes Hop 1 (Browser -> Next.js offline) from Hop 2 (Next.js -> Backend unreachable)
 * without CORS issues or database queries.
 */
export async function GET() {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  try {
    const res = await fetch(`${BASE_URL}/health`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    const latencyMs = Date.now() - startedAt;

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          backendReachable: false,
          reason: "backend_error",
          status: res.status,
          latencyMs,
        },
        {
          status: 503,
          headers: { "Cache-Control": "no-store, max-age=0" },
        },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        backendReachable: true,
        latencyMs,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (err: unknown) {
    clearTimeout(timer);
    const latencyMs = Date.now() - startedAt;
    const isTimeout =
      err instanceof Error && err.name === "AbortError";

    return NextResponse.json(
      {
        ok: false,
        backendReachable: false,
        reason: isTimeout ? "backend_timeout" : "backend_unreachable",
        latencyMs,
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  }
}
