import { describe, expect, it, vi } from "vitest";
import {
  buildCacheScope,
  buildQueryKey,
  QueryCache,
  queryCache,
} from "../queryCache";
import {
  invalidateAfterMutation,
  purgeAllClientCaches,
} from "../cacheInvalidation";
import { pageStateCache } from "../pageStateCache";

describe("QueryCache — Smart Caching, Deduplication, Invalidation & Isolation", () => {
  it("serves cached entries within TTL and eliminates repeated requests on revisit", async () => {
    const cache = new QueryCache(50);
    const scope = buildCacheScope({
      ownerId: "t1",
      userId: "u1",
      branchId: "b1",
    });
    const key = buildQueryKey(scope, "medicines:list", {
      page: 1,
      search: "panadol",
    });

    let apiCalls = 0;
    const fetcher = async () => {
      apiCalls += 1;
      return { ok: true as const, data: { items: ["Panadol"], calls: apiCalls } };
    };

    // 1. First visit -> cache miss -> fetches from server
    const first = await cache.fetch(key, fetcher, {
      tags: ["medicines"],
      staleTimeMs: 60_000,
    });
    expect(first.ok).toBe(true);
    expect(apiCalls).toBe(1);

    // 2. Revisit within TTL -> cache hit -> 0 additional requests
    const second = await cache.fetch(key, fetcher, {
      tags: ["medicines"],
      staleTimeMs: 60_000,
    });
    expect(second.ok).toBe(true);
    expect(apiCalls).toBe(1);

    // 3. Canonical key stability regardless of param insertion order
    const reorderedKey = buildQueryKey(scope, "medicines:list", {
      search: "panadol",
      page: 1,
    });
    expect(reorderedKey).toBe(key);

    const stats = cache.getStats();
    expect(stats.hits).toBe(1);
    expect(stats.misses).toBe(1);
  });

  it("deduplicates concurrent in-flight requests for the same key", async () => {
    const cache = new QueryCache(50);
    const key = buildQueryKey("t1:u1:b1", "inventory:stock", { page: 1 });

    let resolveFetch!: (val: { ok: true; data: string }) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<{ ok: true; data: string }>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const p1 = cache.fetch(key, fetcher, {
      tags: ["inventory"],
      staleTimeMs: 30_000,
    });
    const p2 = cache.fetch(key, fetcher, {
      tags: ["inventory"],
      staleTimeMs: 30_000,
    });

    expect(fetcher).toHaveBeenCalledTimes(1);
    resolveFetch({ ok: true, data: "stock-snapshot" });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual({ ok: true, data: "stock-snapshot" });
    expect(r2).toEqual({ ok: true, data: "stock-snapshot" });
    expect(cache.getStats().deduped).toBe(1);
  });

  it("never caches failed responses", async () => {
    const cache = new QueryCache(50);
    const key = buildQueryKey("t1:u1:b1", "daily-closing:preview", {
      closingDate: "2026-12-03",
    });

    const failRes = await cache.fetch(
      key,
      async () => ({
        ok: false as const,
        error: { status: 500, message: "Server error" },
      }),
      { tags: ["daily-closing"], staleTimeMs: 60_000 },
    );

    expect(failRes.ok).toBe(false);
    expect(cache.get(key)).toBeNull();
  });

  it("protects against out-of-order responses overwriting newer data", async () => {
    const cache = new QueryCache(50);
    const key = buildQueryKey("t1:u1:b1", "dashboard:summary", {
      period: "today",
    });

    let resolveSlow!: (v: { ok: true; data: string }) => void;
    const slowPromise = cache.fetch(
      key,
      () =>
        new Promise<{ ok: true; data: string }>((resolve) => {
          resolveSlow = resolve;
        }),
      { tags: ["dashboard"], staleTimeMs: 60_000, force: true },
    );

    // Newer forced write arrives before slow request settles
    cache.set(key, "newer-data", { tags: ["dashboard"], staleTimeMs: 60_000 });

    resolveSlow({ ok: true, data: "stale-slow-data" });
    await slowPromise;

    expect(cache.get<string>(key)?.data).toBe("newer-data");
  });

  it("enforces bounded LRU memory limit and evicts oldest untouched entries", () => {
    const cache = new QueryCache(3);
    cache.set("k1", 1, { tags: ["medicines"], staleTimeMs: 60_000 });
    cache.set("k2", 2, { tags: ["medicines"], staleTimeMs: 60_000 });
    cache.set("k3", 3, { tags: ["medicines"], staleTimeMs: 60_000 });

    // Touch k1 so k2 becomes least recently used
    expect(cache.get("k1")?.data).toBe(1);

    cache.set("k4", 4, { tags: ["medicines"], staleTimeMs: 60_000 });

    expect(cache.getStats().size).toBe(3);
    expect(cache.get("k2")).toBeNull();
    expect(cache.get("k1")?.data).toBe(1);
    expect(cache.get("k3")?.data).toBe(3);
    expect(cache.get("k4")?.data).toBe(4);
  });

  it("invalidates only affected domain tags on mutations while preserving unrelated caches", () => {
    const scope = buildCacheScope({
      ownerId: "t1",
      userId: "u1",
      branchId: "b1",
    });

    const salesKey = buildQueryKey(scope, "sales:list", { page: 1 });
    const invKey = buildQueryKey(scope, "inventory:stock", { page: 1 });
    const dashKey = buildQueryKey(scope, "dashboard:summary", { period: "today" });
    const closingKey = buildQueryKey(scope, "daily-closing:preview", {
      date: "2026-12-03",
    });
    const medKey = buildQueryKey(scope, "medicines:list", { page: 1 });
    const purKey = buildQueryKey(scope, "purchases:list", { page: 1 });
    const custKey = buildQueryKey(scope, "customers:list", { page: 1 });

    queryCache.set(salesKey, "s1", { tags: ["sales"], staleTimeMs: 60_000 });
    queryCache.set(invKey, "i1", { tags: ["inventory"], staleTimeMs: 60_000 });
    queryCache.set(dashKey, "d1", { tags: ["dashboard"], staleTimeMs: 60_000 });
    queryCache.set(closingKey, "c1", { tags: ["daily-closing"], staleTimeMs: 60_000 });
    queryCache.set(medKey, "m1", { tags: ["medicines"], staleTimeMs: 120_000 });
    queryCache.set(purKey, "p1", { tags: ["purchases"], staleTimeMs: 60_000 });
    queryCache.set(custKey, "cu1", { tags: ["customers"], staleTimeMs: 60_000 });

    // Sale created -> invalidates sales, inventory, dashboard, daily-closing, customers; NOT medicines or purchases
    invalidateAfterMutation("sale_created");

    expect(queryCache.isFresh(queryCache.get(salesKey))).toBe(false);
    expect(queryCache.isFresh(queryCache.get(invKey))).toBe(false);
    expect(queryCache.isFresh(queryCache.get(dashKey))).toBe(false);
    expect(queryCache.isFresh(queryCache.get(closingKey))).toBe(false);
    expect(queryCache.isFresh(queryCache.get(custKey))).toBe(false);

    // Unrelated caches stay fresh!
    expect(queryCache.isFresh(queryCache.get(medKey))).toBe(true);
    expect(queryCache.isFresh(queryCache.get(purKey))).toBe(true);

    // Re-seed customers so we verify purchase_approved does NOT touch customers while invalidating purchases & medicines
    queryCache.set(custKey, "cu2", { tags: ["customers"], staleTimeMs: 60_000 });
    invalidateAfterMutation("purchase_approved");
    expect(queryCache.isFresh(queryCache.get(purKey))).toBe(false);
    expect(queryCache.isFresh(queryCache.get(medKey))).toBe(false);
    expect(queryCache.isFresh(queryCache.get(custKey))).toBe(true);
  });

  it("isolates cache entries across branches, users, and tenants and purges completely on logout", () => {
    const branchAScope = buildCacheScope({
      ownerId: "tenant-1",
      userId: "user-1",
      branchId: "branch-A",
    });
    const branchBScope = buildCacheScope({
      ownerId: "tenant-1",
      userId: "user-1",
      branchId: "branch-B",
    });
    const otherTenantScope = buildCacheScope({
      ownerId: "tenant-2",
      userId: "user-2",
      branchId: "branch-A",
    });

    const keyA = buildQueryKey(branchAScope, "inventory:stock", { page: 1 });
    const keyB = buildQueryKey(branchBScope, "inventory:stock", { page: 1 });
    const keyOther = buildQueryKey(otherTenantScope, "inventory:stock", {
      page: 1,
    });

    queryCache.set(keyA, "Branch A Stock", { tags: ["inventory"], staleTimeMs: 60_000 });
    queryCache.set(keyB, "Branch B Stock", { tags: ["inventory"], staleTimeMs: 60_000 });
    queryCache.set(keyOther, "Tenant 2 Stock", { tags: ["inventory"], staleTimeMs: 60_000 });

    expect(queryCache.get(keyA)?.data).toBe("Branch A Stock");
    expect(queryCache.get(keyB)?.data).toBe("Branch B Stock");
    expect(queryCache.get(keyOther)?.data).toBe("Tenant 2 Stock");

    // UI state is also user-scoped and cleared completely on purgeAllClientCaches()
    pageStateCache.set("tenant-1:user-1", "pos:cart", [{ medicineId: "m1" }]);
    expect(pageStateCache.get("tenant-2:user-2", "pos:cart")).toBeUndefined();
    expect(pageStateCache.get("tenant-1:user-1", "pos:cart")).toHaveLength(1);

    purgeAllClientCaches();
    expect(queryCache.getStats().size).toBe(0);
    expect(pageStateCache.size()).toBe(0);
  });
});
