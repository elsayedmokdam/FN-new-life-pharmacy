"use client";

import { useEffect, useRef, useState } from "react";
import { FiPlus, FiSearch, FiX } from "react-icons/fi";
import { lookupMedicinesAction } from "@/services/actions/medicines.action";
import type { LookupMedicine } from "@/services/types/medicine_interface";
import { useT } from "@/i18n/LocaleProvider";
import { formatDosageFormLabel } from "@/lib/dosageForm";
import { cn } from "@/lib/utils";

/**
 * Searchable async medicine picker backed by GET /medicines/lookup.
 * - Immediately clears `value` (`onSelect(null)`) when text diverges from the selected medicine,
 *   preventing stale or silent empty `medicineId` submissions.
 * - Prevents Enter from submitting the parent form accidentally.
 * - Offers an inline "+ Create new medicine" action when `onRequestCreate` is provided.
 */
export default function MedicinePicker({
  value,
  selectedLabel,
  branchId,
  onSelect,
  onQueryChange,
  onRequestCreate,
  invalid,
  placeholder,
  className,
}: {
  value: string;
  selectedLabel?: string;
  branchId?: string;
  onSelect: (med: LookupMedicine | null) => void;
  onQueryChange?: (q: string) => void;
  onRequestCreate?: (searchQuery: string) => void;
  invalid?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const { t } = useT();
  const [query, setQuery] = useState(selectedLabel ?? "");
  const [prevLabel, setPrevLabel] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<LookupMedicine[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  if (selectedLabel !== prevLabel) {
    setPrevLabel(selectedLabel);
    if (selectedLabel !== undefined) setQuery(selectedLabel);
  }

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 1) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      const res = await lookupMedicinesAction({
        q,
        branchId: branchId || undefined,
        limit: 15,
      });
      if (cancelled) return;
      setLoading(false);
      setHasSearched(true);
      if (res.ok) setResults(res.data.data);
      else setResults([]);
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, branchId, open]);

  const trimmed = query.trim();
  const isUnlinkedTyped = !value && trimmed.length > 0;
  const showDropdown =
    open &&
    (loading ||
      results.length > 0 ||
      (hasSearched && trimmed.length >= 1) ||
      (Boolean(onRequestCreate) && trimmed.length >= 2));

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <div className="relative flex items-center">
        <FiSearch className="pointer-events-none absolute start-2.5 size-3.5 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (!loading && results.length === 1) {
                const only = results[0];
                onSelect(only);
                setQuery(only.brandName);
                setOpen(false);
              } else if (
                !loading &&
                hasSearched &&
                results.length === 0 &&
                onRequestCreate &&
                trimmed.length >= 2
              ) {
                setOpen(false);
                onRequestCreate(trimmed);
              }
            }
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setOpen(true);
            setHasSearched(false);
            onQueryChange?.(val);
            if (!val.trim()) {
              setResults([]);
              onSelect(null);
            } else if (value && val !== selectedLabel) {
              // Prevent stale medicineId when user edits away from a selected medicine
              onSelect(null);
            }
          }}
          placeholder={placeholder ?? t("medicine.pickPlaceholder")}
          className={cn(
            "h-9 w-full rounded-xl border border-input bg-background ps-8 pe-7 text-xs text-foreground outline-none focus:border-ring",
            value && "border-main-color/60 font-semibold",
            isUnlinkedTyped && !invalid && "border-amber-500/80",
            invalid && "border-destructive ring-1 ring-destructive/40",
          )}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
              setHasSearched(false);
              onQueryChange?.("");
              onSelect(null);
            }}
            aria-label={t("app.close")}
            className="absolute end-2 cursor-pointer text-muted-foreground hover:text-foreground"
          >
            <FiX className="size-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lg">
          {loading && (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              {t("app.loading")}
            </div>
          )}
          {!loading &&
            results.map((med) => (
              <button
                key={med._id}
                type="button"
                onClick={() => {
                  onSelect(med);
                  setQuery(med.brandName);
                  setOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs hover:bg-muted"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-foreground">
                    {med.brandName}
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {med.barcode ? (
                      <span className="font-mono text-foreground" dir="ltr">
                        {med.barcode}
                      </span>
                    ) : (
                      med.genericName || "—"
                    )}
                    {med.dosageForm
                      ? ` · ${formatDosageFormLabel(med.dosageForm, t)}`
                      : ""}
                    {med.concentration ? ` · ${med.concentration}` : ""}
                  </div>
                </div>
                {med.availableQuantity !== undefined && (
                  <span className="num shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold">
                    {med.availableQuantity}
                  </span>
                )}
              </button>
            ))}

          {!loading && hasSearched && results.length === 0 && (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              {t("medicine.notFoundCreate")}
            </div>
          )}

          {!loading && onRequestCreate && trimmed.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onRequestCreate(trimmed);
              }}
              className="mt-1 flex w-full cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-main-color/50 bg-main-color/10 px-2.5 py-2 text-start text-xs font-semibold text-main-color hover:bg-main-color/20"
            >
              <FiPlus className="size-3.5 shrink-0" />
              <span className="truncate">
                {t("medicine.createFromSearch", { query: trimmed })}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
