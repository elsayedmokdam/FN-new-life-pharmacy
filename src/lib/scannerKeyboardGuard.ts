"use client";

export const SCANNER_MAX_INTER_KEY_MS = 65;

const BARE_MODIFIER_KEYS = new Set([
  "Control",
  "Shift",
  "Alt",
  "Meta",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "AltGraph",
]);

/** True if the event is a bare modifier key (must not break scanner burst timing). */
export function isBareModifierKey(key: string): boolean {
  return BARE_MODIFIER_KEYS.has(key);
}

/**
 * True if the event is plain unmodified `F12` (the hardware prefix confirmed via
 * AutoHotkey KeyHistory on the Honeywell Youjie YJ-HH350-R-USB scanner:
 * `F12 keydown` -> `F12 keyup` -> barcode characters -> `Enter keydown` -> `Enter keyup`).
 */
export function isUnmodifiedF12Key(
  e: Pick<
    KeyboardEvent,
    "key" | "code" | "keyCode" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey"
  >,
): boolean {
  const isF12 = e.key === "F12" || e.code === "F12" || e.keyCode === 123;
  return isF12 && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey;
}

/** True if the event represents a GS1 FNC1 / Group Separator (ASCII 0x1D / Ctrl+]). */
export function isGs1SeparatorKey(
  e: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey">,
): boolean {
  return (
    e.key === "GroupSeparator" ||
    (e.ctrlKey && !e.altKey && !e.metaKey && e.key === "]")
  );
}

/** True if the event is a printable single character with no shortcut modifiers. */
export function isPrintableScannerChar(
  e: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey">,
): boolean {
  return e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
}

/** True if the event is an Enter or Tab scanner suffix terminator. */
export function isScannerTerminatorKey(
  e: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey">,
): boolean {
  return (
    (e.key === "Enter" || e.key === "Tab") &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey
  );
}

export interface ScannerGuardResult {
  intercepted: boolean;
  gs1Separator: boolean;
}

/**
 * Centralized application-level keyboard guard for USB HID barcode scanners.
 *
 * Specifically intercepts plain unmodified `F12` at the earliest capture phase
 * on both `keydown` and `keyup` so scanners like Honeywell Youjie YJ-HH350-R-USB
 * (which emit `F12` before barcode characters) do not leak `F12` into inputs,
 * barcode buffers, or browser handlers where DOM cancellation is permitted.
 *
 * Preserves:
 * - All printable barcode characters and manual keyboard typing
 * - GS1 DataMatrix `0x1D` (`Ctrl+]`) separators
 * - Configured `Enter` and `Tab` suffix behavior
 * - Normal shortcuts & accessibility (`Ctrl+Shift+I`, `Ctrl+C/V/A`, `Escape`, `Tab`, arrows)
 *
 * Browser limitation:
 * Chrome/Chromium and other browsers may handle reserved shortcuts like `F12`
 * in the browser UI process before page JavaScript can cancel them; DOM
 * `preventDefault()` cannot guarantee blocking DevTools in every browser build.
 */
export class ScannerKeyboardGuard {
  private lastPrintableAt = 0;
  private burstLength = 0;
  private readonly maxInterKeyMs: number;
  private readonly now: () => number;

  constructor(options?: { maxInterKeyMs?: number; now?: () => number }) {
    this.maxInterKeyMs = options?.maxInterKeyMs ?? SCANNER_MAX_INTER_KEY_MS;
    this.now = options?.now ?? (() => Date.now());
  }

  reset(): void {
    this.lastPrintableAt = 0;
    this.burstLength = 0;
  }

  handleKeyDown(e: KeyboardEvent): ScannerGuardResult {
    // Earliest interception of plain unmodified F12 (before or during barcode scans)
    if (isUnmodifiedF12Key(e)) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") {
        e.stopImmediatePropagation();
      }
      // Keep active burst timing alive if F12 occurred mid-scan
      if (this.burstLength > 0) {
        this.lastPrintableAt = this.now();
      }
      return { intercepted: true, gs1Separator: false };
    }

    if (isBareModifierKey(e.key)) {
      return { intercepted: false, gs1Separator: false };
    }

    const now = this.now();

    // Preserve GS1 FNC1 / Group Separator (0x1D / Ctrl+]) without triggering browser behavior
    if (isGs1SeparatorKey(e)) {
      if (
        this.burstLength > 0 &&
        now - this.lastPrintableAt <= this.maxInterKeyMs * 2
      ) {
        e.preventDefault();
        this.lastPrintableAt = now;
      }
      return { intercepted: false, gs1Separator: true };
    }

    if (isPrintableScannerChar(e)) {
      if (
        this.lastPrintableAt > 0 &&
        now - this.lastPrintableAt <= this.maxInterKeyMs
      ) {
        this.burstLength += 1;
      } else {
        this.burstLength = 1;
      }
      this.lastPrintableAt = now;
      return { intercepted: false, gs1Separator: false };
    }

    // Enter / Tab terminators and all other keys pass through untouched
    if (isScannerTerminatorKey(e)) {
      this.burstLength = 0;
      this.lastPrintableAt = 0;
    }

    return { intercepted: false, gs1Separator: false };
  }

  handleKeyUp(e: KeyboardEvent): ScannerGuardResult {
    if (isUnmodifiedF12Key(e)) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") {
        e.stopImmediatePropagation();
      }
      return { intercepted: true, gs1Separator: false };
    }
    return { intercepted: false, gs1Separator: false };
  }
}

export const scannerKeyboardGuard = new ScannerKeyboardGuard();
