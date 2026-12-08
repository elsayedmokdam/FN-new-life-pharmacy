"use client";

import { useState } from "react";
import {
  FiAlertTriangle,
  FiBookOpen,
  FiCheckCircle,
  FiLayers,
  FiMapPin,
  FiPlus,
  FiSearch,
} from "react-icons/fi";
import Money from "@/components/shared/money/Money";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate } from "@/lib/format";
import { formatDosageFormLabel } from "@/lib/dosageForm";
import { decomposeStockUnits } from "@/lib/packaging";
import { confirmLinkCatalogMedicineAction } from "@/services/actions/catalog.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { LookupMedicine } from "@/services/types/medicine_interface";
import type {
  PosSmartSearchPayload,
  SmartSearchMedicineItem,
  SmartSearchReferenceItem,
} from "@/services/types/sale_interface";

interface PosSmartSearchResultsProps {
  data: PosSmartSearchPayload | null;
  loading: boolean;
  includeSimilar: boolean;
  onToggleIncludeSimilar: () => void;
  onSelectSellable: (med: LookupMedicine) => void;
  onSelectReferenceOutOfStock?: (ref: SmartSearchReferenceItem) => void;
  isOwner?: boolean;
  canCreateMedicine: boolean;
  isStacked?: boolean;
}

export default function PosSmartSearchResults({
  data,
  loading,
  includeSimilar,
  onToggleIncludeSimilar,
  onSelectSellable,
  onSelectReferenceOutOfStock,
  isOwner = false,
  canCreateMedicine,
  isStacked = false,
}: PosSmartSearchResultsProps) {
  const { t, locale } = useT();
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [linkedIds, setLinkedIds] = useState<Set<string>>(new Set());

  if (!data && !loading) return null;

  const gridClass = isStacked
    ? "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
    : "grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3";

  const handleLinkCatalogMedicine = async (refItem: SmartSearchReferenceItem) => {
    if (!canCreateMedicine || linkingId) return;
    setLinkingId(refItem.catalogId);
    try {
      const res = await confirmLinkCatalogMedicineAction({
        catalogRefId: refItem.catalogId,
        brandName: refItem.nameEn,
        brandNameAr: refItem.nameAr || undefined,
        activeIngredient: refItem.activeIngredient || undefined,
        concentration: refItem.strength || undefined,
        dosageForm: refItem.dosageForm || undefined,
        manufacturer: refItem.manufacturer || undefined,
        barcode: refItem.barcode || undefined,
        defaultSellingPriceMinor: refItem.referencePriceMinor || undefined,
        isStripBased: refItem.isStripBased,
        stripsPerPack: refItem.stripsPerPack,
      });
      if (!res.ok) {
        notify.apiError(res.error);
        return;
      }
      setLinkedIds((prev) => new Set(prev).add(refItem.catalogId));
      notify.success(t("pos.smartSearchAddedToCatalog"));
    } finally {
      setLinkingId(null);
    }
  };

  const renderStockCard = (
    med: SmartSearchMedicineItem,
    variant: "exact" | "similar",
  ) => (
    <button
      key={`${variant}-${med._id}`}
      type="button"
      onClick={() => onSelectSellable(med as unknown as LookupMedicine)}
      className={`flex cursor-pointer flex-col justify-between gap-1.5 rounded-xl border p-2.5 text-start transition ${
        variant === "similar"
          ? "border-teal-500/35 bg-teal-500/5 hover:border-teal-500 hover:bg-teal-500/10"
          : "border-border bg-muted/30 hover:border-main-color hover:bg-muted/50"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-bold">{med.brandName}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                variant === "exact"
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-teal-500/15 text-teal-700 dark:text-teal-300"
              }`}
            >
              {variant === "exact"
                ? t("pos.matchExact")
                : t("pos.matchSimilar")}
            </span>
          </div>
          {med.brandNameAr && (
            <div className="truncate text-[11px] text-muted-foreground">
              {med.brandNameAr}
            </div>
          )}
          <div className="truncate text-[11px] text-muted-foreground">
            {med.activeIngredient || med.genericName || "—"}
            {med.concentration ? ` · ${med.concentration}` : ""}
            {med.dosageForm
              ? ` · ${formatDosageFormLabel(med.dosageForm, t)}`
              : ""}
          </div>
        </div>
        <div className="shrink-0 text-end">
          <Money
            minor={med.sellingPriceMinor ?? med.defaultSellingPriceMinor}
            className="block text-sm font-bold"
          />
          <span className="num text-[11px] text-muted-foreground">
            {med.isStripBased && (med.stripsPerPack ?? 1) >= 2
              ? (() => {
                  const bd = decomposeStockUnits(
                    med.availableQuantity ?? 0,
                    med.stripsPerPack ?? 1,
                    true,
                  );
                  return t("packaging.stockShort", {
                    packs: bd.completePacks,
                    strips: bd.looseStrips,
                  });
                })()
              : `${t("pos.available")}: ${med.availableQuantity ?? 0}`}
          </span>
        </div>
      </div>

      {variant === "similar" && med.similarity && (
        <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[10px]">
          <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-medium text-teal-800 dark:text-teal-300">
            {t("pos.sameActiveIngredient")}
          </span>
          {med.similarity.sameStrength ? (
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
              {t("pos.sameStrength")}
            </span>
          ) : (
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-800 dark:text-amber-300">
              {t("pos.diffStrength")}
            </span>
          )}
          {med.similarity.sameDosageForm ? (
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
              {t("pos.sameForm")}
            </span>
          ) : (
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-800 dark:text-amber-300">
              {t("pos.diffForm")}
            </span>
          )}
        </div>
      )}

      {med.isNearExpiry && med.nearestEligibleBatch && (
        <div className="inline-flex w-fit items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
          <FiAlertTriangle className="size-3 shrink-0" />
          <span>
            {t("pos.nearExpiryBadge", {
              date: formatDate(med.nearestEligibleBatch.expiryDate, locale),
              qty: med.nearestEligibleBatch.remainingQuantity,
            })}
          </span>
        </div>
      )}
    </button>
  );

  const exactList = data?.exactInBranch ?? [];
  const similarList = data?.similarInBranch ?? [];
  const otherBranches = data?.availableInOtherBranches ?? [];
  const referenceOnly = data?.referenceOnly ?? [];
  const outOfStock = data?.outOfStockInBranch ?? [];
  const hasAnything =
    exactList.length > 0 ||
    similarList.length > 0 ||
    otherBranches.length > 0 ||
    referenceOnly.length > 0 ||
    outOfStock.length > 0;

  return (
    <div className="space-y-3" data-testid="pos-smart-search-results">
      {/* Toolbar toggle for explicit similar search */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <FiSearch className="size-3.5" />
          {loading
            ? t("app.loading")
            : hasAnything
              ? t("pos.smartSearchSummary", {
                  exact: exactList.length,
                  similar: similarList.length,
                  reference: referenceOnly.length,
                })
              : t("pos.smartSearchNoResults")}
        </span>
        <button
          type="button"
          onClick={onToggleIncludeSimilar}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
            includeSimilar
              ? "border-teal-500/40 bg-teal-500/15 text-teal-800 dark:text-teal-300"
              : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <FiLayers className="size-3" />
          {includeSimilar
            ? t("pos.smartSearchSimilarOn")
            : t("pos.smartSearchFindSimilar")}
        </button>
      </div>

      {/* 1. Exact in current branch */}
      {exactList.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase text-muted-foreground">
            {t("pos.sectionExactInBranch")} ({exactList.length})
          </div>
          <div className={gridClass}>
            {exactList.map((med) => renderStockCard(med, "exact"))}
          </div>
        </div>
      )}

      {/* 2. Similar medicines available in current branch */}
      {similarList.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
            <span className="font-bold uppercase text-teal-700 dark:text-teal-300">
              {t("pos.sectionSimilarInBranch")} ({similarList.length})
            </span>
            <span className="text-[10px] text-muted-foreground">
              {t("pos.pharmacistVerifyHint")}
            </span>
          </div>
          <div className={gridClass}>
            {similarList.map((med) => renderStockCard(med, "similar"))}
          </div>
        </div>
      )}

      {/* 2b. Out of stock in current branch (Owner may add with confirmation; Staff blocked) */}
      {outOfStock.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase text-amber-700 dark:text-amber-300">
            {t("pos.sectionOutOfStockInBranch")} ({outOfStock.length})
          </div>
          <div className={gridClass}>
            {outOfStock.map((med) =>
              isOwner ? (
                <button
                  key={`oos-${med._id}`}
                  type="button"
                  data-testid={`pos-oos-med-${med._id}`}
                  onClick={() =>
                    onSelectSellable(med as unknown as LookupMedicine)
                  }
                  className="flex cursor-pointer flex-col justify-between gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/5 p-2.5 text-start transition hover:border-amber-500 hover:bg-amber-500/10"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold">
                          {med.brandName}
                        </span>
                        <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                          {t("pos.outOfStockBadge")}
                        </span>
                      </div>
                      {med.brandNameAr && (
                        <div className="truncate text-[11px] text-muted-foreground">
                          {med.brandNameAr}
                        </div>
                      )}
                      <div className="truncate text-[11px] text-muted-foreground">
                        {med.activeIngredient || med.genericName || "—"}
                        {med.concentration ? ` · ${med.concentration}` : ""}
                        {med.dosageForm
                          ? ` · ${formatDosageFormLabel(med.dosageForm, t)}`
                          : ""}
                      </div>
                    </div>
                    <div className="shrink-0 text-end">
                      <Money
                        minor={
                          med.sellingPriceMinor ?? med.defaultSellingPriceMinor
                        }
                        className="block text-sm font-bold"
                      />
                      <span className="num text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        {t("pos.available")}: 0
                      </span>
                    </div>
                  </div>
                </button>
              ) : (
                <div
                  key={`oos-${med._id}`}
                  className="flex flex-col justify-between gap-1.5 rounded-xl border border-dashed border-border bg-muted/20 p-2.5 text-start opacity-75"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold">
                          {med.brandName}
                        </span>
                        <span className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                          {t("pos.outOfStockBadge")}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {med.activeIngredient || med.genericName || "—"}
                      </div>
                    </div>
                    <div className="shrink-0 text-end">
                      <Money
                        minor={
                          med.sellingPriceMinor ?? med.defaultSellingPriceMinor
                        }
                        className="block text-sm font-bold"
                      />
                      <span className="num text-[11px] text-destructive">
                        {t("pos.available")}: 0
                      </span>
                    </div>
                  </div>
                </div>
              ),
            )}
          </div>
        </div>
      )}

      {/* 3. Available in other authorized branches (read-only informational) */}
      {otherBranches.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase text-sky-700 dark:text-sky-300">
            {t("pos.sectionOtherBranches")} ({otherBranches.length})
          </div>
          <div className={gridClass}>
            {otherBranches.map((item) => (
              <div
                key={`${item.branchId}-${item.medicineId}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-sky-500/25 bg-sky-500/5 p-2.5 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="truncate font-semibold">{item.brandName}</div>
                  <div className="flex items-center gap-1 text-[11px] text-sky-700 dark:text-sky-300">
                    <FiMapPin className="size-3 shrink-0" />
                    <span className="truncate">{item.branchName}</span>
                  </div>
                  {item.activeIngredient && (
                    <div className="truncate text-[10px] text-muted-foreground">
                      {item.activeIngredient}
                      {item.concentration ? ` · ${item.concentration}` : ""}
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-end">
                  <Money minor={item.sellingPriceMinor} className="block text-xs" />
                  <span className="num text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                    {t("pos.available")}: {item.availableQuantity}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Reference Catalog Only (Not in branch inventory — non-sellable!) */}
      {referenceOnly.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted-foreground">
            <FiBookOpen className="size-3.5" />
            <span>
              {t("pos.sectionReferenceOnly")} ({referenceOnly.length})
            </span>
          </div>
          <div className={gridClass}>
            {referenceOnly.map((ref) => {
              const alreadyLinked = linkedIds.has(ref.catalogId);
              return (
                <div
                  key={ref.catalogId}
                  data-testid="pos-reference-only-card"
                  className="flex flex-col justify-between gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="font-bold text-foreground">
                        {ref.nameEn}
                      </span>
                      <span className="shrink-0 rounded-full border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        {t("pos.matchReferenceOnly")}
                      </span>
                    </div>
                    {ref.nameAr && (
                      <div className="text-[11px] text-muted-foreground">
                        {ref.nameAr}
                      </div>
                    )}
                    <div className="text-[11px] text-muted-foreground">
                      {ref.activeIngredient || "—"}
                      {ref.strength ? ` · ${ref.strength}` : ""}
                      {ref.dosageForm
                        ? ` · ${formatDosageFormLabel(ref.dosageForm, t)}`
                        : ""}
                    </div>
                    {ref.manufacturer && (
                      <div className="text-[10px] text-muted-foreground">
                        {ref.manufacturer}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-1.5">
                    <div className="text-[11px] text-muted-foreground">
                      {ref.referencePriceMinor ? (
                        <Money minor={ref.referencePriceMinor} />
                      ) : (
                        t("pos.notInBranchStock")
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isOwner && onSelectReferenceOutOfStock && (
                        <AppButton
                          size="sm"
                          variant="secondary"
                          data-testid={`pos-ref-add-invoice-${ref.catalogId}`}
                          onClick={() => onSelectReferenceOutOfStock(ref)}
                        >
                          <FiPlus className="size-3" />
                          {t("pos.addToInvoiceWithoutStock")}
                        </AppButton>
                      )}
                      {canCreateMedicine && (
                        <AppButton
                          size="sm"
                          variant="outline"
                          disabled={alreadyLinked}
                          loading={linkingId === ref.catalogId}
                          onClick={() => void handleLinkCatalogMedicine(ref)}
                        >
                          {alreadyLinked ? (
                            <>
                              <FiCheckCircle className="size-3 text-emerald-600" />
                              {t("pos.addedToCatalog")}
                            </>
                          ) : (
                            <>
                              <FiPlus className="size-3" />
                              {t("pos.addToPharmacyCatalog")}
                            </>
                          )}
                        </AppButton>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
