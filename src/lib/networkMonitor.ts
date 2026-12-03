"use client";

export type ConnectionStatus =
  | "online"
  | "offline"
  | "unstable"
  | "backend_unavailable";

export interface NetworkSnapshot {
  status: ConnectionStatus;
  hasHadIncident: boolean;
  incidentId: number;
  checking: boolean;
  lastLatencyMs: number | null;
  lastCheckedAt: number | null;
}

export interface NetworkMonitorOptions {
  healthUrl?: string;
  probeTimeoutMs?: number;
  slowThresholdMs?: number;
  minProbeCooldownMs?: number;
  backoffScheduleMs?: number[];
  fetchImpl?: typeof fetch;
}

type StatusListener = (snapshot: NetworkSnapshot) => void;
type RecoveryListener = (incidentId: number) => void;

const DEFAULT_BACKOFF_MS = [4000, 8000, 15000, 30000];

export class NetworkMonitor {
  private readonly healthUrl: string;
  private readonly probeTimeoutMs: number;
  private readonly slowThresholdMs: number;
  private readonly minProbeCooldownMs: number;
  private readonly backoffScheduleMs: number[];
  private readonly fetchImpl?: typeof fetch;

  private snapshot: NetworkSnapshot = {
    status: "online",
    hasHadIncident: false,
    incidentId: 0,
    checking: false,
    lastLatencyMs: null,
    lastCheckedAt: null,
  };

  private listeners = new Set<StatusListener>();
  private recoveryListeners = new Set<RecoveryListener>();
  private refCount = 0;
  private probePromise: Promise<ConnectionStatus> | null = null;
  private lastProbeStartedAt = 0;
  private backoffTimer: ReturnType<typeof setTimeout> | null = null;
  private backoffAttempt = 0;
  private lastRecoveredIncidentId = 0;

  constructor(options: NetworkMonitorOptions = {}) {
    this.healthUrl = options.healthUrl ?? "/api/health";
    this.probeTimeoutMs = options.probeTimeoutMs ?? 4500;
    this.slowThresholdMs = options.slowThresholdMs ?? 2500;
    this.minProbeCooldownMs = options.minProbeCooldownMs ?? 2000;
    this.backoffScheduleMs = options.backoffScheduleMs ?? DEFAULT_BACKOFF_MS;
    this.fetchImpl = options.fetchImpl;
  }

  getSnapshot(): NetworkSnapshot {
    return this.snapshot;
  }

  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onRecover(listener: RecoveryListener): () => void {
    this.recoveryListeners.add(listener);
    return () => {
      this.recoveryListeners.delete(listener);
    };
  }

  start(): () => void {
    this.refCount += 1;
    if (this.refCount === 1 && typeof window !== "undefined") {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        this.transitionTo("offline");
        this.scheduleBackoffProbe();
      }
      window.addEventListener("offline", this.handleBrowserOffline);
      window.addEventListener("online", this.handleBrowserOnline);
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", this.handleVisibility);
      }
    }
    return () => {
      this.refCount = Math.max(0, this.refCount - 1);
      if (this.refCount === 0) {
        this.teardown();
      }
    };
  }

  private teardown() {
    this.clearBackoffTimer();
    if (typeof window !== "undefined") {
      window.removeEventListener("offline", this.handleBrowserOffline);
      window.removeEventListener("online", this.handleBrowserOnline);
    }
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.handleVisibility);
    }
  }

  private emit() {
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  private updateSnapshot(patch: Partial<NetworkSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.emit();
  }

  private transitionTo(next: ConnectionStatus, extra?: Partial<NetworkSnapshot>) {
    const prev = this.snapshot.status;
    if (next === "online") {
      this.clearBackoffTimer();
      this.backoffAttempt = 0;
      const shouldAnnounceRecovery =
        prev !== "online" &&
        this.snapshot.hasHadIncident &&
        this.snapshot.incidentId > 0 &&
        this.lastRecoveredIncidentId < this.snapshot.incidentId;

      const recoveredId = this.snapshot.incidentId;
      this.updateSnapshot({
        ...extra,
        status: "online",
        checking: false,
      });

      if (shouldAnnounceRecovery) {
        this.lastRecoveredIncidentId = recoveredId;
        for (const cb of this.recoveryListeners) {
          cb(recoveredId);
        }
      }
      return;
    }

    // Entering or updating a degraded state
    const startingNewIncident = prev === "online" || this.snapshot.incidentId === 0;
    const nextIncidentId = startingNewIncident
      ? this.snapshot.incidentId + 1
      : this.snapshot.incidentId;

    this.updateSnapshot({
      ...extra,
      status: next,
      hasHadIncident: true,
      incidentId: nextIncidentId,
      checking: false,
    });
  }

  private handleBrowserOffline = () => {
    this.transitionTo("offline");
    this.scheduleBackoffProbe();
  };

  private handleBrowserOnline = () => {
    // Do NOT blindly trust navigator.onLine: verify real reachability via /api/health
    void this.checkConnectivity({ force: true });
  };

  private handleVisibility = () => {
    if (typeof document === "undefined") return;
    if (document.visibilityState === "hidden") {
      this.clearBackoffTimer();
      return;
    }
    if (this.snapshot.status !== "online") {
      void this.checkConnectivity({ force: true });
    }
  };

  private clearBackoffTimer() {
    if (this.backoffTimer !== null) {
      clearTimeout(this.backoffTimer);
      this.backoffTimer = null;
    }
  }

  private scheduleBackoffProbe() {
    if (this.snapshot.status === "online") return;
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    ) {
      return;
    }
    if (this.backoffTimer !== null) return;

    const idx = Math.min(
      this.backoffAttempt,
      this.backoffScheduleMs.length - 1,
    );
    const delay = this.backoffScheduleMs[idx];
    this.backoffAttempt += 1;

    this.backoffTimer = setTimeout(() => {
      this.backoffTimer = null;
      if (this.snapshot.status === "online") return;
      void this.checkConnectivity({ force: true });
    }, delay);
  }

  async checkConnectivity(
    options: { force?: boolean } = {},
  ): Promise<ConnectionStatus> {
    if (this.probePromise) return this.probePromise;

    const now = Date.now();
    if (
      !options.force &&
      now - this.lastProbeStartedAt < this.minProbeCooldownMs
    ) {
      return this.snapshot.status;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      this.transitionTo("offline", { lastCheckedAt: now });
      this.scheduleBackoffProbe();
      return "offline";
    }

    this.lastProbeStartedAt = now;
    this.updateSnapshot({ checking: true });

    const doFetch =
      this.fetchImpl ??
      (typeof globalThis !== "undefined" ? globalThis.fetch : undefined);

    if (!doFetch) {
      this.updateSnapshot({ checking: false });
      return this.snapshot.status;
    }

    this.probePromise = (async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        this.probeTimeoutMs,
      );
      const started = Date.now();

      try {
        const res = await doFetch(this.healthUrl, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        const latencyMs = Date.now() - started;

        if (res.ok) {
          let body: { ok?: boolean; backendReachable?: boolean } | null = null;
          try {
            body = await res.json();
          } catch {
            body = { ok: true, backendReachable: true };
          }
          if (body?.backendReachable === false || body?.ok === false) {
            this.transitionTo("backend_unavailable", {
              lastLatencyMs: latencyMs,
              lastCheckedAt: Date.now(),
            });
            this.scheduleBackoffProbe();
            return "backend_unavailable";
          }

          if (
            this.snapshot.status === "online" &&
            latencyMs > this.slowThresholdMs
          ) {
            this.transitionTo("unstable", {
              lastLatencyMs: latencyMs,
              lastCheckedAt: Date.now(),
            });
            this.scheduleBackoffProbe();
            return "unstable";
          }

          this.transitionTo("online", {
            lastLatencyMs: latencyMs,
            lastCheckedAt: Date.now(),
          });
          return "online";
        }

        if (res.status === 503 || res.status === 502 || res.status === 504) {
          this.transitionTo("backend_unavailable", {
            lastLatencyMs: latencyMs,
            lastCheckedAt: Date.now(),
          });
          this.scheduleBackoffProbe();
          return "backend_unavailable";
        }

        // Other HTTP responses still prove browser + Next.js are reachable
        this.transitionTo("online", {
          lastLatencyMs: latencyMs,
          lastCheckedAt: Date.now(),
        });
        return "online";
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        const isAbort = err instanceof Error && err.name === "AbortError";
        const browserOnline =
          typeof navigator === "undefined" || navigator.onLine !== false;

        if (isAbort && browserOnline) {
          this.transitionTo("unstable", { lastCheckedAt: Date.now() });
          this.scheduleBackoffProbe();
          return "unstable";
        }

        this.transitionTo("offline", { lastCheckedAt: Date.now() });
        this.scheduleBackoffProbe();
        return "offline";
      } finally {
        this.probePromise = null;
      }
    })();

    return this.probePromise;
  }

  /**
   * Called by `safeAction` / `notify.apiError` when a request encounters a transport
   * failure (`network`) or timeout (`timeout`). Never called for HTTP 4xx/5xx responses.
   */
  reportRequestFailure(kind: "network" | "timeout"): void {
    if (kind === "network") {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        this.transitionTo("offline");
        this.scheduleBackoffProbe();
        return;
      }
      // Browser claims online, but transport failed -> probe /api/health to distinguish
      // confirmed offline vs backend_unavailable
      if (this.snapshot.status === "online") {
        this.transitionTo("offline");
      }
      void this.checkConnectivity({ force: false });
      return;
    }

    // Timeout indicates unstable connectivity rather than confirmed offline
    if (this.snapshot.status === "online") {
      this.transitionTo("unstable");
    }
    void this.checkConnectivity({ force: false });
  }

  /** Called when an authenticated request succeeds while degraded. */
  reportRequestSuccess(): void {
    if (
      this.snapshot.status === "unstable" ||
      this.snapshot.status === "backend_unavailable"
    ) {
      this.transitionTo("online", { lastCheckedAt: Date.now() });
    }
  }

  /**
   * Returns true when a generic non-transactional API error toast should be suppressed
   * because the centralized connection banner already communicates the incident.
   */
  shouldSuppressErrorToast(kind: "network" | "timeout"): boolean {
    if (kind === "network") return true;
    if (kind === "timeout" && this.snapshot.status !== "online") return true;
    return false;
  }

  /** Reset internal state (used in unit tests). */
  resetForTests(): void {
    this.teardown();
    this.refCount = 0;
    this.probePromise = null;
    this.lastProbeStartedAt = 0;
    this.backoffAttempt = 0;
    this.lastRecoveredIncidentId = 0;
    this.snapshot = {
      status: "online",
      hasHadIncident: false,
      incidentId: 0,
      checking: false,
      lastLatencyMs: null,
      lastCheckedAt: null,
    };
  }
}

export const networkMonitor = new NetworkMonitor();
