"use client";

import { useCallback, useRef } from "react";

/**
 * Synchronous ref-based single-flight lock for async handlers & `useTransition` mutations.
 *
 * React's `useTransition` sets `isPending` asynchronously on the next render, leaving a
 * synchronous window where rapid double-clicks or Enter+Click can dispatch duplicate
 * server actions and trigger duplicate notifications. `run(key, fn)` acquires the lock
 * synchronously on the first call and releases it in `finally`.
 */
export function useSingleFlight() {
  const activeKeysRef = useRef<Set<string>>(new Set());

  const isInFlight = useCallback((key: string): boolean => {
    return activeKeysRef.current.has(key);
  }, []);

  const run = useCallback(
    async <T>(key: string, task: () => Promise<T> | T): Promise<T | undefined> => {
      if (activeKeysRef.current.has(key)) {
        return undefined;
      }
      activeKeysRef.current.add(key);
      try {
        return await task();
      } finally {
        activeKeysRef.current.delete(key);
      }
    },
    [],
  );

  return { run, isInFlight };
}
