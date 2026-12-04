"use client";

import type { HttpResult } from "@/services/utils/httpError";

export type CacheTag =
  | "dashboard"
  | "medicines"
  | "medicine-lookup"
  | "customers"
  | "inventory"
  | "batches"
  | "sales"
  | "sales-returns"
  | "deliveries"
  | "delivery-personnel"
  | "purchases"
  | "suppliers"
  | "supplier-ledger"
  | "shifts"
  | "shift-schedules"
  | "attendance"
  | "payroll"
  | "daily-closing"
  | "expenses"
  | "reports"
  | "notifications"
  | "branches";

export interface CacheEntry<T = unknown> {
  key: string;
  data: T;
  tags: CacheTag[];
  updatedAt: number;
  staleTimeMs: number;
  gcTimeMs: number;
  invalidated: boolean;
  version: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  deduped: number;
  evictions: number;
  size: number;
}

type KeyListener = (event: "updated" | "invalidated" | "cleared") => void;

function canonicalize(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined && obj[k] !== "")
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`).join(",")}}`;
}

export function buildCacheScope({
  userId,
  ownerId,
  branchId,
}: {
  userId?: string | null;
  ownerId?: string | null;
  branchId?: string | null;
}): string {
  return `${userId || "anon"}:${ownerId || "global"}:${branchId || "all"}`;
}

export function buildQueryKey(
  scope: string,
  domain: string,
  params?: Record<string, unknown>,
): string {
  return `${scope}::${domain}::${canonicalize(params ?? {})}`;
}

/**
 * Centralized, zero-dependency, tenant/user/branch-scoped LRU SWR query cache.
 * - Deduplicates simultaneous identical requests via in-flight promise map.
 * - Never caches failed (`!res.ok`) results.
 * - Prevents stale out-of-order responses from overwriting newer data via monotonic versions.
 * - Supports targeted domain-tag invalidation and full purge on logout/account switch.
 */
export class QueryCache {
  private readonly maxEntries: number;
  private entries = new Map<string, CacheEntry>();
  private inFlight = new Map<string, Promise<HttpResult<unknown>>>();
  private listeners = new Map<string, Set<KeyListener>>();
  private globalInvalidationListeners = new Set<(tags: CacheTag[]) => void>();
  private versionSeq = 0;
  private stats: Omit<CacheStats, "size"> = {
    hits: 0,
    misses: 0,
    deduped: 0,
    evictions: 0,
  };

  constructor(maxEntries = 120) {
    this.maxEntries = maxEntries;
  }

  getStats(): CacheStats {
    return { ...this.stats, size: this.entries.size };
  }

  private touchLru(key: string, entry: CacheEntry) {
    this.entries.delete(key);
    this.entries.set(key, entry);
  }

  private pruneAndEnforceLimit() {
    const now = Date.now();
    for (const [k, entry] of this.entries.entries()) {
      if (now - entry.updatedAt > entry.gcTimeMs) {
        this.entries.delete(k);
      }
    }
    while (this.entries.size > this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (!oldestKey) break;
      this.entries.delete(oldestKey);
      this.stats.evictions += 1;
    }
  }

  private notifyKey(key: string, event: "updated" | "invalidated" | "cleared") {
    const subs = this.listeners.get(key);
    if (!subs) return;
    for (const cb of subs) cb(event);
  }

  subscribe(key: string, listener: KeyListener): () => void {
    let subs = this.listeners.get(key);
    if (!subs) {
      subs = new Set();
      this.listeners.set(key, subs);
    }
    subs.add(listener);
    return () => {
      subs?.delete(listener);
      if (subs && subs.size === 0) {
        this.listeners.delete(key);
      }
    };
  }

  onInvalidateTags(listener: (tags: CacheTag[]) => void): () => void {
    this.globalInvalidationListeners.add(listener);
    return () => {
      this.globalInvalidationListeners.delete(listener);
    };
  }

  get<T>(key: string): CacheEntry<T> | null {
    const entry = this.entries.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;
    if (Date.now() - entry.updatedAt > entry.gcTimeMs) {
      this.entries.delete(key);
      return null;
    }
    this.touchLru(key, entry);
    return entry;
  }

  isFresh(entry: CacheEntry | null): boolean {
    if (!entry) return false;
    if (entry.invalidated) return false;
    if (entry.staleTimeMs <= 0) return false;
    return Date.now() - entry.updatedAt < entry.staleTimeMs;
  }

  set<T>(
    key: string,
    data: T,
    options: {
      tags: CacheTag[];
      staleTimeMs: number;
      gcTimeMs?: number;
      version?: number;
    },
  ): CacheEntry<T> {
    const existing = this.entries.get(key);
    const nextVersion = options.version ?? ++this.versionSeq;
    // Prevent stale out-of-order responses from overwriting newer data
    if (existing && nextVersion < existing.version) {
      return existing as CacheEntry<T>;
    }

    const entry: CacheEntry<T> = {
      key,
      data,
      tags: options.tags,
      updatedAt: Date.now(),
      staleTimeMs: options.staleTimeMs,
      gcTimeMs: options.gcTimeMs ?? Math.max(options.staleTimeMs * 4, 180_000),
      invalidated: false,
      version: nextVersion,
    };
    this.touchLru(key, entry);
    this.pruneAndEnforceLimit();
    this.notifyKey(key, "updated");
    return entry;
  }

  /**
   * Seeds cache with SSR `initial` data ONLY if no fresher entry already exists
   * (prevents stale Next.js Router Cache SSR props from overwriting a fresh post-mutation cache!).
   */
  seed<T>(
    key: string,
    data: T,
    options: {
      tags: CacheTag[];
      staleTimeMs: number;
      gcTimeMs?: number;
    },
  ): CacheEntry<T> {
    const existing = this.get<T>(key);
    if (existing && !existing.invalidated) {
      return existing;
    }
    return this.set(key, data, options);
  }

  /**
   * Executes a deduplicated query fetch. Returns cached data immediately when fresh
   * (unless `force` is true), deduplicates concurrent identical requests, and NEVER
   * stores failed (`!res.ok`) results.
   */
  async fetch<T>(
    key: string,
    fetcher: () => Promise<HttpResult<T>>,
    options: {
      tags: CacheTag[];
      staleTimeMs: number;
      gcTimeMs?: number;
      force?: boolean;
    },
  ): Promise<HttpResult<T>> {
    const cached = this.get<T>(key);
    if (!options.force && this.isFresh(cached) && cached) {
      this.stats.hits += 1;
      return { ok: true, data: cached.data };
    }

    const active = this.inFlight.get(key) as
      | Promise<HttpResult<T>>
      | undefined;
    if (active) {
      this.stats.deduped += 1;
      return active;
    }

    this.stats.misses += 1;
    const reqVersion = ++this.versionSeq;

    const promise = (async (): Promise<HttpResult<T>> => {
      try {
        const res = await fetcher();
        if (res.ok) {
          this.set(key, res.data, {
            tags: options.tags,
            staleTimeMs: options.staleTimeMs,
            gcTimeMs: options.gcTimeMs,
            version: reqVersion,
          });
        }
        return res;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise as Promise<HttpResult<unknown>>);
    return promise;
  }

  invalidateTags(tags: CacheTag[]): void {
    if (!tags.length) return;
    const tagSet = new Set(tags);
    const affectedKeys: string[] = [];

    for (const [key, entry] of this.entries.entries()) {
      if (entry.tags.some((t) => tagSet.has(t))) {
        entry.invalidated = true;
        affectedKeys.push(key);
      }
    }

    for (const key of affectedKeys) {
      this.notifyKey(key, "invalidated");
    }
    for (const listener of this.globalInvalidationListeners) {
      listener(tags);
    }
  }

  clearAll(): void {
    const keys = [...this.entries.keys(), ...this.listeners.keys()];
    this.entries.clear();
    this.inFlight.clear();
    const unique = new Set(keys);
    for (const key of unique) {
      this.notifyKey(key, "cleared");
    }
  }

  resetStatsForTests(): void {
    this.stats = { hits: 0, misses: 0, deduped: 0, evictions: 0 };
  }
}

export const queryCache = new QueryCache(120);
