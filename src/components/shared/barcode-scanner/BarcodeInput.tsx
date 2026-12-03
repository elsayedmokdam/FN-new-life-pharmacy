"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FiCamera, FiCheckCircle, FiLoader, FiMaximize } from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/utils";
import { useHardwareScanner } from "./hooks/useHardwareScanner";

export interface BarcodeInputProps {
  onScan: (barcode: string) => void | Promise<void>;
  /** Optional controlled value (if caller also uses input for live text search, e.g. POS). */
  value?: string;
  onChange?: (value: string) => void;
  /** Optional camera button callback inside the input bar. */
  onOpenCamera?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  /** Enable global USB/Bluetooth HID keyboard-wedge capture even if input loses focus. */
  globalWedge?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** Suppress identical consecutive scans within this window in ms (default 450ms). */
  dedupeWindowMs?: number;
  /** Clear internal input value automatically after submitting a scan (default true). */
  clearOnScan?: boolean;
  /** Optional ref to focus the input imperatively from parent. */
  inputRef?: React.RefObject<HTMLInputElement | null>;
  className?: string;
}

/**
 * Dedicated continuous-scanning barcode input supporting:
 * - USB / Bluetooth HID hardware scanners (Enter & Tab terminators + global focus-loss wedge)
 * - Manual barcode entry with Enter submit
 * - Accidental parent-form submission prevention
 * - Duplicate rapid-scan suppression
 * - Visual ready / loading / success indicators
 */
export default function BarcodeInput({
  onScan,
  value,
  onChange,
  onOpenCamera,
  placeholder,
  autoFocus = false,
  globalWedge = true,
  loading = false,
  disabled = false,
  dedupeWindowMs = 450,
  clearOnScan = true,
  inputRef: externalRef,
  className,
}: BarcodeInputProps) {
  const { t } = useT();
  const internalRef = useRef<HTMLInputElement>(null);
  const inputRef = externalRef ?? internalRef;

  const [uncontrolled, setUncontrolled] = useState("");
  const [recentSuccess, setRecentSuccess] = useState(false);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const isControlled = value !== undefined;
  const currentVal = isControlled ? value : uncontrolled;

  const setVal = useCallback(
    (next: string) => {
      if (isControlled) onChange?.(next);
      else setUncontrolled(next);
    },
    [isControlled, onChange],
  );

  useEffect(() => {
    if (autoFocus && !disabled) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [autoFocus, disabled, inputRef]);

  const emitScan = useCallback(
    (raw: string) => {
      const code = raw.trim();
      if (code.length < 3 || disabled || loading) return;

      const now = Date.now();
      const prev = lastScanRef.current;
      if (prev.code === code && now - prev.at < dedupeWindowMs) {
        return;
      }
      lastScanRef.current = { code, at: now };

      if (clearOnScan) setVal("");
      setRecentSuccess(true);
      window.setTimeout(() => setRecentSuccess(false), 700);
      void onScan(code);
    },
    [clearOnScan, dedupeWindowMs, disabled, loading, onScan, setVal],
  );

  useHardwareScanner({
    enabled: globalWedge && !disabled && !loading,
    onScan: emitScan,
    dedupeWindowMs,
    ignoreElementRef: inputRef,
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || (e.key === "Tab" && currentVal.trim().length >= 3)) {
      e.preventDefault();
      e.stopPropagation();
      emitScan(currentVal);
    }
  };

  return (
    <div className={cn("relative flex items-center gap-2", className)}>
      <div className="relative flex-1">
        <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground">
          {loading ? (
            <FiLoader className="size-4 animate-spin text-main-color" />
          ) : recentSuccess ? (
            <FiCheckCircle className="size-4 text-emerald-500" />
          ) : (
            <FiMaximize className="size-4" />
          )}
        </span>

        <input
          ref={inputRef}
          type="text"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          maxLength={256}
          disabled={disabled}
          value={currentVal}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? t("scanner.inputPlaceholder")}
          aria-label={placeholder ?? t("scanner.inputPlaceholder")}
          className="h-11 w-full rounded-xl border border-input bg-background ps-10 pe-10 font-mono text-sm outline-none transition focus:border-main-color focus:ring-2 focus:ring-main-color/20 disabled:opacity-60"
        />

        {/* Ready status pulse dot */}
        <span
          title={t("scanner.ready")}
          className={cn(
            "pointer-events-none absolute end-3 top-1/2 size-2.5 -translate-y-1/2 rounded-full",
            loading
              ? "animate-ping bg-sky-500"
              : disabled
                ? "bg-muted-foreground/40"
                : "animate-pulse bg-emerald-500",
          )}
        />
      </div>

      {onOpenCamera && (
        <button
          type="button"
          disabled={disabled}
          onClick={onOpenCamera}
          title={t("scanner.cameraScan")}
          aria-label={t("scanner.cameraScan")}
          className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-input bg-card px-3.5 text-sm font-medium text-foreground transition hover:border-main-color hover:bg-muted disabled:opacity-50"
        >
          <FiCamera className="size-4 text-main-color" />
          <span className="hidden sm:inline">{t("scanner.cameraScan")}</span>
        </button>
      )}
    </div>
  );
}
