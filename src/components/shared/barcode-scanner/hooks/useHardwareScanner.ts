"use client";

import { useEffect, useRef } from "react";
import {
  isBareModifierKey,
  isGs1SeparatorKey,
  isPrintableScannerChar,
  isScannerTerminatorKey,
  isUnmodifiedF12Key,
  SCANNER_MAX_INTER_KEY_MS,
} from "@/lib/scannerKeyboardGuard";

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
 * - Ignores and cancels stray scanner `F12` prefix/mid-scan keys without adding them to the barcode buffer.
 * - Ignores normal human typing (inter-keystroke interval > maxInterKeyMs) and unrelated inputs.
 * - Suppresses bounce/duplicate rapid scans within `dedupeWindowMs`.
 */
export function useHardwareScanner({
  enabled,
  onScan,
  maxInterKeyMs = SCANNER_MAX_INTER_KEY_MS,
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
      // Defensive F12 handling if rendered without global ScannerKeyboardGuardProvider
      if (isUnmodifiedF12Key(e)) {
        e.preventDefault();
        e.stopPropagation();
        if (buffer.length > 0) {
          lastKeyAt = Date.now();
        }
        return;
      }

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

      // Bare modifier keydown (Shift, Control, Alt, Meta) must not break burst timing
      if (isBareModifierKey(e.key)) {
        return;
      }

      const now = Date.now();
      if (lastKeyAt > 0 && now - lastKeyAt > maxInterKeyMs) {
        buffer = "";
      }
      lastKeyAt = now;

      if (isScannerTerminatorKey(e)) {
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
      if (isGs1SeparatorKey(e)) {
        e.preventDefault();
        buffer += "\x1d";
        return;
      }

      if (isPrintableScannerChar(e)) {
        buffer += e.key;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isUnmodifiedF12Key(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, [enabled, maxInterKeyMs, minLength, dedupeWindowMs, ignoreElementRef]);
}
