"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pageStateCache } from "@/lib/pageStateCache";
import { useCacheScope } from "./useCacheScope";

/**
 * Drop-in `useState` replacement that preserves UI state (search, filters, tabs,
 * pagination, or active drafts) across Next.js route navigations in memory,
 * strictly isolated by `userId:ownerId:role` and purged on logout.
 */
export function usePreservedState<T>(
  key: string,
  initialValue: T | (() => T),
): [T, (next: T | ((prev: T) => T)) => void] {
  const { userScope } = useCacheScope();
  const userScopeRef = useRef(userScope);
  const keyRef = useRef(key);

  useEffect(() => {
    userScopeRef.current = userScope;
    keyRef.current = key;
  }, [userScope, key]);

  const [value, setValueState] = useState<T>(() => {
    const cached = pageStateCache.get<T>(userScope, key);
    if (cached !== undefined) return cached;
    return typeof initialValue === "function"
      ? (initialValue as () => T)()
      : initialValue;
  });

  const setValue = useCallback((next: T | ((prev: T) => T)) => {
    setValueState((prev) => {
      const resolved =
        typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      pageStateCache.set(userScopeRef.current, keyRef.current, resolved);
      return resolved;
    });
  }, []);

  return [value, setValue];
}

/**
 * Saves and restores window scroll position per route key in memory across
 * client-side page navigations (scoped to the authenticated user).
 */
export function useScrollRestoration(routeKey: string): void {
  const { userScope } = useCacheScope();
  const scrollKey = `scroll:${routeKey}`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedY = pageStateCache.get<number>(userScope, scrollKey);
    if (typeof savedY === "number" && savedY > 0) {
      const raf = window.requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, behavior: "instant" as ScrollBehavior });
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [userScope, scrollKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let lastY = window.scrollY;
    const onScroll = () => {
      lastY = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      pageStateCache.set(userScope, scrollKey, lastY);
    };
  }, [userScope, scrollKey]);
}
