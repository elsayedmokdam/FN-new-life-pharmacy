import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import toast from "react-hot-toast";
import { NetworkMonitor, networkMonitor } from "../networkMonitor";
import { classifyHttpError } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import {
  __resetNotifyDedupForTests,
  notify,
} from "@/services/utils/helpers/alerts";

vi.mock("react-hot-toast", () => {
  const fn = vi.fn();
  return {
    default: Object.assign(fn, {
      success: vi.fn(),
      error: vi.fn(),
      loading: vi.fn(),
      dismiss: vi.fn(),
    }),
  };
});

describe("NetworkMonitor, safeAction & HTTP error classification (Scenarios 1-3, 6-10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __resetNotifyDedupForTests();
    networkMonitor.resetForTests();
    Object.defineProperty(window.navigator, "onLine", {
      value: true,
      configurable: true,
    });
  });

  afterEach(() => {
    networkMonitor.resetForTests();
    vi.restoreAllMocks();
  });

  it("Scenario 1 & 2 & 6: starts online with zero recovery toast, detects idle offline, verifies /api/health on online, and fires recovery once", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, backendReachable: true }),
    });
    const mon = new NetworkMonitor({
      fetchImpl: fetchMock as unknown as typeof fetch,
      minProbeCooldownMs: 0,
    });
    const onRecover = vi.fn();
    mon.onRecover(onRecover);
    const stop = mon.start();

    // Scenario 1: Initially online -> no incident, no recovery toast
    expect(mon.getSnapshot().status).toBe("online");
    expect(onRecover).not.toHaveBeenCalled();

    // Scenario 2: Browser disconnects while idle
    Object.defineProperty(window.navigator, "onLine", {
      value: false,
      configurable: true,
    });
    window.dispatchEvent(new Event("offline"));
    expect(mon.getSnapshot().status).toBe("offline");
    expect(mon.getSnapshot().incidentId).toBe(1);

    // Scenario 6: Browser reconnects -> verifies real reachability via /api/health
    Object.defineProperty(window.navigator, "onLine", {
      value: true,
      configurable: true,
    });
    window.dispatchEvent(new Event("online"));
    await vi.waitFor(() => {
      expect(mon.getSnapshot().status).toBe("online");
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/health",
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
    expect(onRecover).toHaveBeenCalledTimes(1);

    // Calling checkConnectivity again while already online does NOT re-fire recovery
    await mon.checkConnectivity({ force: true });
    expect(onRecover).toHaveBeenCalledTimes(1);

    stop();
  });

  it("Scenario 7: repeated disconnect/reconnect flapping emits at most one recovery per distinct incident and deduplicates concurrent probes", async () => {
    let resolveProbe!: (val: unknown) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveProbe = resolve;
        }),
    );
    const mon = new NetworkMonitor({
      fetchImpl: fetchMock as unknown as typeof fetch,
      minProbeCooldownMs: 0,
    });
    const onRecover = vi.fn();
    mon.onRecover(onRecover);
    const stop = mon.start();

    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("offline")); // repeated offline event
    expect(mon.getSnapshot().incidentId).toBe(1);

    // Rapid parallel probes share one in-flight request
    const p1 = mon.checkConnectivity({ force: true });
    const p2 = mon.checkConnectivity({ force: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveProbe({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, backendReachable: true }),
    });
    await Promise.all([p1, p2]);
    expect(mon.getSnapshot().status).toBe("online");
    expect(onRecover).toHaveBeenCalledTimes(1);

    stop();
  });

  it("Scenario 8: distinguishes backend_unavailable (503 from /api/health) from confirmed offline while user internet is connected", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({
        ok: false,
        backendReachable: false,
        reason: "backend_unreachable",
      }),
    });
    const mon = new NetworkMonitor({
      fetchImpl: fetchMock as unknown as typeof fetch,
      minProbeCooldownMs: 0,
    });
    const stop = mon.start();

    const result = await mon.checkConnectivity({ force: true });
    expect(result).toBe("backend_unavailable");
    expect(mon.getSnapshot().status).toBe("backend_unavailable");
    expect(mon.getSnapshot().status).not.toBe("offline");

    stop();
  });

  it("Scenario 3: safeAction catches Hop 1 Server Action TypeError and suppresses generic network toast spam", async () => {
    Object.defineProperty(window.navigator, "onLine", {
      value: false,
      configurable: true,
    });

    const res = await safeAction(() =>
      Promise.reject(new TypeError("Failed to fetch")),
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(0);
      expect(res.error.kind).toBe("network");
      notify.apiError(res.error);
    }

    expect(networkMonitor.getSnapshot().status).toBe("offline");
    // Generic API error toast is suppressed because the offline banner represents it
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("Scenario 9 & 10: HTTP 4xx, auth (401/403), and 5xx server errors are NEVER suppressed and NEVER misclassified as offline", () => {
    const cases = [
      { status: 400, message: "Invalid quantity", expectedKind: "http_4xx" },
      { status: 401, message: "Unauthorized", expectedKind: "auth" },
      { status: 403, message: "Forbidden action", expectedKind: "auth" },
      { status: 404, message: "Medicine not found", expectedKind: "http_4xx" },
      { status: 409, message: "Duplicate barcode", expectedKind: "http_4xx" },
      { status: 422, message: "Validation failed", expectedKind: "http_4xx" },
      { status: 500, message: "Internal server error", expectedKind: "http_5xx" },
      { status: 502, message: "Bad gateway", expectedKind: "http_5xx" },
      { status: 503, message: "Service unavailable", expectedKind: "http_5xx" },
      { status: 504, message: "Gateway timeout", expectedKind: "http_5xx" },
    ] as const;

    for (const c of cases) {
      expect(classifyHttpError({ status: c.status, message: c.message })).toBe(
        c.expectedKind,
      );
      notify.apiError({ status: c.status, message: c.message });
    }

    expect(toast.error).toHaveBeenCalledTimes(cases.length);
    // None of these HTTP errors should mark the user as offline
    expect(networkMonitor.getSnapshot().status).toBe("online");
  });
});
