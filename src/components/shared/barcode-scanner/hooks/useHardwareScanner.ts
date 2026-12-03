"use client";

import { useEffect, useRef } from "react";

export interface UseHardwareScannerOptions {
  /** Whether the global keyboard-wedge listener is active. */
  enabled: boolean;
  /** Callback invoked when a complete hardware-scanner burst is captured. */
  onScan: (barcode: string) => void;
  /** Maximum ms between consecutive scanner keystrokes (default 65ms — distinguishes scanners from typing). */
  maxInterKeyMs?: number;
  /** Minimum barcode length to accept (default 3). */
  minLength?: number;
  /** Suppress identical duplicate scans within this window in ms (default 450ms). */
  dedupeWindowMs?: number;
  /** Optional ref to an input that handles its own Enter/Tab submit (skipped by window wedge). */
  ignoreElementRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Listens globally for USB / Bluetooth HID keyboard-wedge barcode scanners.
 * - Captures rapid character bursts terminated by Enter or Tab even when focus drifts.
 * - Ignores normal human typing (inter-keystroke interval > maxInterKeyMs) and unrelated inputs.
 * - Suppresses bounce/duplicate rapid scans within `dedupeWindowMs`.
 */
export function useHardwareScanner({
  enabled,
  onScan,
  maxInterKeyMs = 65,
  minLength = 3,
  dedupeWindowMs = 450,
  ignoreElementRef,
}: UseHardwareScannerOptions) {
  const onScanRef = useRef(onScan);
  const lastEmitRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!enabled) return undefined;

    let buffer = "";
    let lastKeyAt = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (ignoreElementRef?.current && target === ignoreElementRef.current) {
        return;
      }
      // Do not hijack normal typing inside unrelated form fields
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const now = Date.now();
      if (lastKeyAt > 0 && now - lastKeyAt > maxInterKeyMs) {
        buffer = "";
      }
      lastKeyAt = now;

      if (e.key === "Enter" || e.key === "Tab") {
        if (buffer.length >= minLength) {
          e.preventDefault();
          e.stopPropagation();
          const scanned = buffer.trim();
          buffer = "";
          if (scanned.length >= minLength) {
            const prev = lastEmitRef.current;
            if (prev.code === scanned && now - prev.at < dedupeWindowMs) {
              return;
            }
            lastEmitRef.current = { code: scanned, at: now };
            onScanRef.current(scanned);
          }
        } else {
          buffer = "";
        }
        return;
      }

      // Preserve GS1 FNC1 / Group Separator (ASCII 29) if emitted as control key
      if (e.key === "GroupSeparator" || (e.ctrlKey && e.key === "]")) {
        buffer += "\x1d";
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [enabled, maxInterKeyMs, minLength, dedupeWindowMs, ignoreElementRef]);
}
