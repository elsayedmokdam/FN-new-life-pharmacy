"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiCamera,
  FiCheckCircle,
  FiDatabase,
  FiLoader,
  FiMaximize,
  FiX,
} from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import { formatDosageFormLabel } from "@/lib/dosageForm";
import { formatMinor } from "@/lib/money";
import { decomposeStockUnits } from "@/lib/packaging";
import {
  isBareModifierKey,
  isGs1SeparatorKey,
  isPrintableScannerChar,
  isUnmodifiedF12Key,
  SCANNER_MAX_INTER_KEY_MS,
} from "@/lib/scannerKeyboardGuard";
import { cn } from "@/lib/utils";
import { searchBarcodesAction } from "@/services/actions/medicines.action";
import type { PartialBarcodeMatch } from "@/services/types/medicine_interface";
import { useHardwareScanner } from "./hooks/useHardwareScanner";

export interface BarcodeInputProps {
  onScan: (barcode: string) => void | Promise<void>;
  /** Optional controlled value (if caller also uses input for live text search, e.g. Sales Invoice). */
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
  /** Enable live debounced partial-barcode prefix lookup dropdown for manual keyboard input. */
  enablePartialSearch?: boolean;
  /** Branch ID for stock enrichment during partial barcode search. */
  partialSearchBranchId?: string;
  /** Include centralized reference catalog (`medicine_catalog`) in partial barcode results. */
  partialSearchIncludeCatalog?: boolean;
  /** Minimum character length to trigger partial barcode search (default 3). */
  partialSearchMinLength?: number;
  /** Callback when user explicitly selects a match from the partial barcode dropdown. */
  onSelectPartialMatch?: (match: PartialBarcodeMatch) => void;
  /** Optional ref to focus the input imperatively from parent. */
  inputRef?: React.RefObject<HTMLInputElement | null>;
  className?: string;
}

const looksLikeBarcodeInput = (val: string) => {
  const s = val.trim();
  if (s.length < 3) return false;
  // Numeric / GS1 / standard barcode characters (at least 3 digits or barcode-like token)
  return /^[0-9A-Za-z\-().\]\x1d]{3,64}$/.test(s) && /\d{3,}/.test(s);
};

function HighlightedBarcode({
  barcode,
  prefix,
}: {
  barcode: string;
  prefix: string;
}) {
  const p = prefix.trim();
  if (!p) return <span className="font-mono">{barcode}</span>;
  const idx = barcode.toLowerCase().indexOf(p.toLowerCase());
  if (idx < 0) return <span className="font-mono">{barcode}</span>;
  return (
    <span className="font-mono">
      {barcode.slice(0, idx)}
      <mark className="rounded bg-main-color/20 px-0.5 font-bold text-main-color">
        {barcode.slice(idx, idx + p.length)}
      </mark>
      {barcode.slice(idx + p.length)}
    </span>
  );
}

/**
 * Dedicated continuous-scanning barcode input supporting:
 * - USB / Bluetooth HID hardware scanners (Enter & Tab terminators + global focus-loss wedge)
 * - Live debounced partial-barcode prefix search for manual typing (non-interfering with hardware bursts)
 * - Stale-request protection via monotonic sequence guard
 * - Clear button, loading indicator, keyboard navigation, and duplicate-barcode awareness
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
  enablePartialSearch = false,
  partialSearchBranchId,
  partialSearchIncludeCatalog = false,
  partialSearchMinLength = 3,
  onSelectPartialMatch,
  inputRef: externalRef,
  className,
}: BarcodeInputProps) {
  const { t } = useT();
  const internalRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = externalRef ?? internalRef;

  const [uncontrolled, setUncontrolled] = useState("");
  const [recentSuccess, setRecentSuccess] = useState(false);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const isControlled = value !== undefined;
  const currentVal = isControlled ? value : uncontrolled;

  // Partial barcode search state
  const [partialOpen, setPartialOpen] = useState(false);
  const [partialLoading, setPartialLoading] = useState(false);
  const [partialResults, setPartialResults] = useState<PartialBarcodeMatch[]>([]);
  const [partialHasSearched, setPartialHasSearched] = useState(false);
  const [partialPrefix, setPartialPrefix] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);

  // Hardware-scanner burst detection & stale-response guard
  const lastKeystrokeAtRef = useRef(0);
  const isScannerBurstRef = useRef(false);
  const reqSeqRef = useRef(0);

  const setVal = useCallback(
    (next: string) => {
      if (isControlled) onChange?.(next);
      else setUncontrolled(next);
    },
    [isControlled, onChange],
  );

  const closePartialDropdown = useCallback(() => {
    setPartialOpen(false);
    setActiveIndex(-1);
  }, []);

  useEffect(() => {
    if (autoFocus && !disabled) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [autoFocus, disabled, inputRef]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        closePartialDropdown();
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [closePartialDropdown]);

  const canSearchPartial =
    enablePartialSearch &&
    !disabled &&
    currentVal.trim().length >= partialSearchMinLength &&
    looksLikeBarcodeInput(currentVal.trim());

  // Debounced partial barcode search (skipped during rapid hardware-scanner bursts)
  useEffect(() => {
    if (!canSearchPartial) {
      reqSeqRef.current += 1;
      return;
    }
    const trimmed = currentVal.trim();
    const delayMs = isScannerBurstRef.current ? 380 : 240;
    const seq = ++reqSeqRef.current;

    const timer = window.setTimeout(async () => {
      isScannerBurstRef.current = false;
      setPartialLoading(true);
      setPartialOpen(true);
      try {
        const res = await searchBarcodesAction({
          q: trimmed,
          branchId: partialSearchBranchId || undefined,
          includeCatalog: partialSearchIncludeCatalog,
          limit: 12,
        });
        if (seq !== reqSeqRef.current) return;
        setPartialLoading(false);
        setPartialHasSearched(true);
        if (res.ok) {
          setPartialResults(res.data.data.results ?? []);
          setPartialPrefix(res.data.data.normalizedPrefix || trimmed);
          setActiveIndex(-1);
        } else {
          setPartialResults([]);
        }
      } catch {
        if (seq !== reqSeqRef.current) return;
        setPartialLoading(false);
        setPartialResults([]);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    canSearchPartial,
    currentVal,
    partialSearchBranchId,
    partialSearchIncludeCatalog,
  ]);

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
      reqSeqRef.current += 1;
      isScannerBurstRef.current = false;
      closePartialDropdown();
      setPartialResults([]);
      setPartialHasSearched(false);

      if (clearOnScan) setVal("");
      setRecentSuccess(true);
      window.setTimeout(() => setRecentSuccess(false), 700);
      void onScan(code);
    },
    [
      clearOnScan,
      closePartialDropdown,
      dedupeWindowMs,
      disabled,
      loading,
      onScan,
      setVal,
    ],
  );

  const selectPartialMatch = useCallback(
    (match: PartialBarcodeMatch) => {
      reqSeqRef.current += 1;
      closePartialDropdown();
      setPartialResults([]);
      setPartialHasSearched(false);
      if (clearOnScan) setVal("");
      if (onSelectPartialMatch) {
        onSelectPartialMatch(match);
      } else if (match.matchedBarcode) {
        void onScan(match.matchedBarcode);
      }
    },
    [clearOnScan, closePartialDropdown, onScan, onSelectPartialMatch, setVal],
  );

  useHardwareScanner({
    enabled: globalWedge && !disabled && !loading,
    onScan: emitScan,
    dedupeWindowMs,
    ignoreElementRef: inputRef,
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Defensive F12 interception when rendered standalone (Honeywell YJ-HH350-R-USB F12 prefix)
    if (isUnmodifiedF12Key(e.nativeEvent)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (isBareModifierKey(e.key)) return;

    // Preserve GS1 FNC1 / Group Separator (0x1D / Ctrl+]) inside focused BarcodeInput
    if (isGs1SeparatorKey(e.nativeEvent)) {
      e.preventDefault();
      e.stopPropagation();
      setVal(`${currentVal}\x1d`);
      lastKeystrokeAtRef.current = Date.now();
      return;
    }

    // Detect rapid hardware-scanner bursts (< 65ms between characters)
    if (isPrintableScannerChar(e.nativeEvent)) {
      const now = Date.now();
      if (
        lastKeystrokeAtRef.current > 0 &&
        now - lastKeystrokeAtRef.current < SCANNER_MAX_INTER_KEY_MS
      ) {
        isScannerBurstRef.current = true;
      }
      lastKeystrokeAtRef.current = now;
    }

    if (enablePartialSearch && partialOpen && partialResults.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % partialResults.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev <= 0 ? partialResults.length - 1 : prev - 1,
        );
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        closePartialDropdown();
        return;
      }
    }

    if (e.key === "Enter" || (e.key === "Tab" && currentVal.trim().length >= 3)) {
      e.preventDefault();
      e.stopPropagation();
      // If user explicitly navigated to a candidate with arrow keys, select that candidate
      if (
        e.key === "Enter" &&
        enablePartialSearch &&
        partialOpen &&
        activeIndex >= 0 &&
        partialResults[activeIndex]
      ) {
        selectPartialMatch(partialResults[activeIndex]);
        return;
      }
      // If manual partial entry matched multiple prefix candidates (not an exact scanner burst),
      // keep dropdown open so employee chooses explicitly instead of failing exact scan!
      if (
        e.key === "Enter" &&
        enablePartialSearch &&
        partialOpen &&
        !isScannerBurstRef.current &&
        partialResults.length > 1 &&
        !partialResults.some((r) => r.matchType === "exact")
      ) {
        return;
      }
      // If exactly one reliable match exists after manual complete entry
      if (
        e.key === "Enter" &&
        enablePartialSearch &&
        partialOpen &&
        !isScannerBurstRef.current &&
        partialResults.length === 1 &&
        partialHasSearched
      ) {
        selectPartialMatch(partialResults[0]);
        return;
      }
      emitScan(currentVal);
    }
  };

  const showDropdown =
    canSearchPartial &&
    partialOpen &&
    (partialLoading || partialResults.length > 0 || partialHasSearched);

  const isBusy = loading || (canSearchPartial && partialLoading);

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <div className="relative flex items-center gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {isBusy ? (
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
            onFocus={() => {
              if (enablePartialSearch && partialResults.length > 0) {
                setPartialOpen(true);
              }
            }}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={handleKeyDown}
            onKeyUp={(e) => {
              if (isUnmodifiedF12Key(e.nativeEvent)) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            placeholder={placeholder ?? t("scanner.inputPlaceholder")}
            aria-label={placeholder ?? t("scanner.inputPlaceholder")}
            className="h-11 w-full rounded-xl border border-input bg-background ps-10 pe-16 font-mono text-sm outline-none transition focus:border-main-color focus:ring-2 focus:ring-main-color/20 disabled:opacity-60"
          />

          <div className="absolute end-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
            {currentVal.length > 0 && !disabled && (
              <button
                type="button"
                onClick={() => {
                  reqSeqRef.current += 1;
                  setVal("");
                  setPartialResults([]);
                  setPartialHasSearched(false);
                  closePartialDropdown();
                  inputRef.current?.focus();
                }}
                aria-label={t("scanner.clearInput")}
                title={t("scanner.clearInput")}
                className="cursor-pointer rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <FiX className="size-4" />
              </button>
            )}
            {/* Ready status pulse dot */}
            <span
              title={t("scanner.ready")}
              className={cn(
                "pointer-events-none size-2.5 rounded-full",
                isBusy
                  ? "animate-ping bg-sky-500"
                  : disabled
                    ? "bg-muted-foreground/40"
                    : "animate-pulse bg-emerald-500",
              )}
            />
          </div>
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

      {showDropdown && (
        <div
          role="listbox"
          aria-label={t("scanner.partialMatchesTitle")}
          className="absolute z-50 mt-1.5 max-h-80 w-full overflow-y-auto rounded-2xl border border-border bg-popover p-1.5 shadow-xl"
        >
          {partialLoading && (
            <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-muted-foreground">
              <FiLoader className="size-3.5 animate-spin text-main-color" />
              <span>{t("scanner.searchingBarcodes")}</span>
            </div>
          )}

          {!partialLoading && partialResults.length > 0 && (
            <>
              <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                <span>
                  {t("scanner.partialMatchesCount", {
                    count: partialResults.length,
                  })}
                </span>
                <span>{t("scanner.chooseMatchHint")}</span>
              </div>
              <div className="space-y-1">
                {partialResults.map((match, idx) => {
                  const key = `${match.source}-${match.medicineId ?? match.catalogRefId}-${match.matchedBarcode}-${idx}`;
                  const isActive = idx === activeIndex;
                  const formLabel = formatDosageFormLabel(match.dosageForm, t);
                  const stockBd =
                    match.availableQuantity !== undefined
                      ? decomposeStockUnits(
                          match.availableQuantity,
                          match.stripsPerPack,
                          match.isStripBased,
                        )
                      : null;

                  return (
                    <button
                      key={key}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectPartialMatch(match)}
                      className={cn(
                        "flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border px-3 py-2 text-start transition",
                        isActive
                          ? "border-main-color bg-main-color/10"
                          : "border-transparent hover:border-border hover:bg-muted/60",
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-foreground">
                            {match.brandName}
                          </span>
                          {match.brandNameAr && (
                            <span className="truncate text-[11px] text-muted-foreground">
                              ({match.brandNameAr})
                            </span>
                          )}
                          {match.matchType === "exact" ? (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              {t("scanner.exactMatchBadge")}
                            </span>
                          ) : (
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                              {t("scanner.prefixMatchBadge")}
                            </span>
                          )}
                          {match.source === "catalog" && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                              <FiDatabase className="size-2.5" />
                              {t("scanner.catalogSourceBadge")}
                            </span>
                          )}
                          {match.hasDuplicateBarcode && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
                              <FiAlertTriangle className="size-2.5" />
                              {t("catalog.duplicateBarcodeBadge")}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                          <span dir="ltr" className="text-foreground">
                            <HighlightedBarcode
                              barcode={match.matchedBarcode}
                              prefix={partialPrefix}
                            />
                          </span>
                          {formLabel && <span>• {formLabel}</span>}
                          {match.concentration && (
                            <span>• {match.concentration}</span>
                          )}
                          {match.manufacturer && (
                            <span>• {match.manufacturer}</span>
                          )}
                          {match.isStripBased && match.stripsPerPack >= 2 && (
                            <span className="rounded bg-main-color/10 px-1.5 py-0.5 text-[10px] font-semibold text-main-color">
                              {t("packaging.stripsBadge", {
                                count: match.stripsPerPack,
                              })}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-end">
                        {match.sellingPriceMinor > 0 && (
                          <span className="num block text-xs font-bold text-foreground">
                            {formatMinor(match.sellingPriceMinor)}
                          </span>
                        )}
                        {stockBd && (
                          <span
                            className={cn(
                              "num text-[10px] font-semibold",
                              stockBd.totalBaseUnits > 0
                                ? "text-emerald-700 dark:text-emerald-300"
                                : "text-destructive",
                            )}
                          >
                            {match.isStripBased
                              ? t("packaging.stockShort", {
                                  packs: stockBd.completePacks,
                                  strips: stockBd.looseStrips,
                                })
                              : `${t("pos.available")}: ${stockBd.totalBaseUnits}`}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {!partialLoading && partialHasSearched && partialResults.length === 0 && (
            <div className="px-3 py-2.5 text-xs text-muted-foreground">
              {t("scanner.noPartialMatches")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
