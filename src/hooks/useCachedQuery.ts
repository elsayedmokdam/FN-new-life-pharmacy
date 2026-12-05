"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { networkMonitor } from "@/lib/networkMonitor";
import {
  buildQueryKey,
  queryCache,
  type CacheTag,
} from "@/lib/queryCache";
import { useNetworkStatus } from "@/components/network/NetworkStatusProvider";
import { notify } from "@/services/utils/helpers/alerts";
import type { HttpErrorShape, HttpResult } from "@/services/utils/httpError";
import { safeAction } from "@/services/utils/safeAction";
import { useCacheScope } from "./useCacheScope";

export interface UseCachedQueryOptions<T> {
  domain: string;
  params?: Record<string, unknown>;
  tags: CacheTag[];
  /** Duration (ms) before cached entry triggers background SWR. Use `0` for always-fresh financial views. */
  staleTimeMs: number;
  /** Maximum retention window (ms) before GC eviction. */
  gcTimeMs?: number;
  /** Server Action fetcher returning `HttpResult<{ data: T }>` or `HttpResult<T>`. */
  fetcher: () => Promise<HttpResult<T>>;
  /** Optional SSR-hydrated initial data (seeded only if no fresher cache entry exists). */
  initialData?: T;
  /** Matches the params that produced `initialData`; prevents seeding wrong filter keys. */
  initialParamsMatch?: boolean;
  enabled?: boolean;
  branchIdOverride?: string | null;
  /** If true, keeps previous filter/page data visible while switching keys (avoids flicker). */
  keepPreviousData?: boolean;
  /** If true, clears `data` to null on fetch error (recommended for Daily Closing financial views). */
  clearDataOnError?: boolean;
  /** Show `notify.apiError` when a fetch fails (default true). */
  notifyOnError?: boolean;
  /** Always run a live background fetch on mount even when `initialData` was seeded (for router-cached operational queues). */
  revalidateOnMount?: boolean;
}

export interface UseCachedQueryResult<T> {
  data: T | undefined;
  error: HttpErrorShape | null;
  isLoading: boolean;
  isRefreshing: boolean;
  isOfflineData: boolean;
  updatedAt: number | null;
  refetch: (options?: { force?: boolean }) => Promise<void>;
  setLocalData: (next: T) => void;
}

export function useCachedQuery<T>({
  domain,
  params,
  tags,
  staleTimeMs,
  gcTimeMs,
  fetcher,
  initialData,
  initialParamsMatch = true,
  enabled = true,
  branchIdOverride,
  keepPreviousData = true,
  clearDataOnError = false,
  notifyOnError = true,
  revalidateOnMount = false,
}: UseCachedQueryOptions<T>): UseCachedQueryResult<T> {
  const { queryScope } = useCacheScope(branchIdOverride);
  const { isOffline } = useNetworkStatus();

  const serializedParams = JSON.stringify(params ?? {});
  const key = useMemo(
    () => buildQueryKey(queryScope, domain, params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryScope, domain, serializedParams],
  );

  const [data, setData] = useState<T | undefined>(() => {
    const existing = queryCache.get<T>(key);
    if (existing) return existing.data;
    return initialParamsMatch ? initialData : undefined;
  });
  const [updatedAt, setUpdatedAt] = useState<number | null>(() => {
    const existing = queryCache.get<T>(key);
    if (existing) return existing.updatedAt;
    return initialParamsMatch && initialData !== undefined ? Date.now() : null;
  });
  const [error, setError] = useState<HttpErrorShape | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (!enabled) return false;
    const existing = queryCache.get<T>(key);
    return !existing && !(initialParamsMatch && initialData !== undefined);
  });
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const fetcherRef = useRef(fetcher);
  const tagsRef = useRef(tags);
  const activeKeyRef = useRef(key);
  const requestSeqRef = useRef(0);
  const dataRef = useRef(data);
  const initialDataRef = useRef(initialData);
  const initialParamsMatchRef = useRef(initialParamsMatch);
  const hydratedWithSsrRef = useRef(false);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);
  useEffect(() => {
    tagsRef.current = tags;
  }, [tags]);
  useEffect(() => {
    activeKeyRef.current = key;
  }, [key]);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  useEffect(() => {
    initialDataRef.current = initialData;
  }, [initialData]);
  useEffect(() => {
    initialParamsMatchRef.current = initialParamsMatch;
  }, [initialParamsMatch]);

  const executeFetch = useCallback(
    async (opts: { force?: boolean } = {}) => {
      const targetKey = activeKeyRef.current;
      const cached = queryCache.get<T>(targetKey);

      // If offline, serve valid cached data without triggering a failing request
      if (networkMonitor.getSnapshot().status === "offline") {
        if (cached) {
          setData(cached.data);
          setUpdatedAt(cached.updatedAt);
          setIsLoading(false);
          setIsRefreshing(false);
        }
        return;
      }

      if (!opts.force && queryCache.isFresh(cached) && cached) {
        setData(cached.data);
        setUpdatedAt(cached.updatedAt);
        setError(null);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      const hasDisplayData =
        Boolean(cached) || (keepPreviousData && dataRef.current !== undefined);

      if (cached) {
        setData(cached.data);
        setUpdatedAt(cached.updatedAt);
      } else if (!keepPreviousData) {
        setData(undefined);
      }

      if (hasDisplayData) {
        setIsRefreshing(true);
        setIsLoading(false);
      } else {
        setIsLoading(true);
        setIsRefreshing(false);
      }

      const res = await queryCache.fetch<T>(
        targetKey,
        () => safeAction(() => fetcherRef.current()),
        {
          tags: tagsRef.current,
          staleTimeMs,
          gcTimeMs,
          force: opts.force,
        },
      );

      // Ignore stale responses if key changed or a newer request finished
      if (activeKeyRef.current !== targetKey || requestSeqRef.current !== seq) {
        return;
      }

      setIsLoading(false);
      setIsRefreshing(false);

      if (res.ok) {
        const freshEntry = queryCache.get<T>(targetKey);
        setData(res.data);
        setUpdatedAt(freshEntry?.updatedAt ?? Date.now());
        setError(null);
      } else {
        setError(res.error);
        if (clearDataOnError) {
          setData(undefined);
        }
        if (notifyOnError) {
          notify.apiError(res.error);
        }
      }
    },
    [clearDataOnError, gcTimeMs, keepPreviousData, notifyOnError, staleTimeMs],
  );

  // Trigger initial fetch / SWR on key or enabled change
  useEffect(() => {
    activeKeyRef.current = key;
    if (!enabled) return;
    const cached = queryCache.get<T>(key);

    if (
      !cached &&
      initialDataRef.current !== undefined &&
      initialParamsMatchRef.current &&
      !hydratedWithSsrRef.current
    ) {
      hydratedWithSsrRef.current = true;
      queryCache.seed<T>(key, initialDataRef.current, {
        tags: tagsRef.current,
        staleTimeMs,
        gcTimeMs,
      });
      setData(initialDataRef.current);
      setError(null);
      setIsLoading(false);
      setIsRefreshing(false);
      if (!revalidateOnMount) {
        return;
      }
      // Revalidate live in the background when opted in (e.g., Pending Delivery Invoices)
      // so prefetched or Next.js Router Cache SSR payloads never mask newly created records.
      void executeFetch({ force: true });
      return;
    }

    if (cached && queryCache.isFresh(cached)) {
      setData(cached.data);
      setUpdatedAt(cached.updatedAt);
      setError(null);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    void executeFetch({ force: staleTimeMs === 0 });
  }, [enabled, key, executeFetch, staleTimeMs, gcTimeMs, revalidateOnMount]);

  // Subscribe to targeted tag invalidations & cache updates for this active key
  useEffect(() => {
    if (!enabled) return;
    return queryCache.subscribe(key, (event) => {
      if (event === "updated") {
        const latest = queryCache.get<T>(key);
        if (latest) {
          setData(latest.data);
          setUpdatedAt(latest.updatedAt);
        }
      } else if (event === "invalidated") {
        void executeFetch({ force: true });
      } else if (event === "cleared") {
        setData(undefined);
        setUpdatedAt(null);
      }
    });
  }, [enabled, key, executeFetch]);

  // On network recovery, revalidate ONLY mounted views that are stale/errored
  useEffect(() => {
    if (!enabled) return;
    return networkMonitor.onRecover(() => {
      const cached = queryCache.get<T>(activeKeyRef.current);
      if (!cached || !queryCache.isFresh(cached)) {
        void executeFetch({ force: true });
      }
    });
  }, [enabled, executeFetch]);

  const setLocalData = useCallback(
    (next: T) => {
      queryCache.set(activeKeyRef.current, next, {
        tags: tagsRef.current,
        staleTimeMs,
        gcTimeMs,
      });
      setData(next);
      setUpdatedAt(Date.now());
    },
    [gcTimeMs, staleTimeMs],
  );

  return {
    data,
    error,
    isLoading,
    isRefreshing,
    isOfflineData: isOffline && data !== undefined,
    updatedAt,
    refetch: executeFetch,
    setLocalData,
  };
}
