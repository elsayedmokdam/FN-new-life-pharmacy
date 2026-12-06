"use client";

import { useState, useTransition } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiDatabase,
  FiLayers,
  FiPackage,
} from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import Money from "@/components/shared/money/Money";
import { useT } from "@/i18n/LocaleProvider";
import { useSingleFlight } from "@/hooks/useSingleFlight";
import {
  getDosageFormOptions,
  getPackagingTypeOptions,
  normalizeDosageFormClient,
  normalizePackagingTypeClient,
} from "@/lib/dosageForm";
import { formatRate, minorToInput, parseMinor } from "@/lib/money";
import {
  computeStripPriceMinor,
  inferDefaultPackaging,
} from "@/lib/packaging";
import {
  getScannerPricingErrorKey,
  initScannerPricingState,
  updateScannerSellingPrice,
  validateScannerPricing,
  type ScannerDiscountMode,
  type ScannerPricingInputMode,
  type ScannerPricingState,
} from "@/lib/scannerPricing";
import ScannerPricingFields from "./ScannerPricingFields";
import { confirmLinkCatalogMedicineAction } from "@/services/actions/catalog.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { ReferenceCatalogEntry } from "@/services/types/catalog_interface";
import type { PackagingType } from "@/services/types/enums";
import type {
  Medicine,
  ParsedBarcodeInfo,
} from "@/services/types/medicine_interface";
import type { OcrCatalogMatch } from "@/services/types/purchase_interface";

export interface PurchaseTransferHints {
  purchasePriceMajor: string;
  sellingPriceMajor: string;
  discountInput?: string;
  discountMode?: ScannerDiscountMode;
  activePricingInput?: ScannerPricingInputMode;
  pricingSource?: "barcode_scan" | "ocr_item";
}

export interface UnifiedReviewRequest {
  source: "barcode_scan" | "ocr_item";
  rowIndex?: number;
  barcode?: string | null;
  parsed?: ParsedBarcodeInfo | null;
  ambiguous?: boolean;
  tenantMedicine?: Medicine | null;
  catalogMatches?: Array<ReferenceCatalogEntry | OcrCatalogMatch>;
  initialName?: string;
  initialActiveIngredient?: string;
  initialStrength?: string;
  initialDosageForm?: string;
  initialSellingPriceMajor?: string;
  initialPurchasePriceMajor?: string;
  warnings?: string[];
}

function getCatalogId(c: ReferenceCatalogEntry | OcrCatalogMatch): string {
  return "_id" in c ? c._id : c.catalogId;
}

function UnifiedMedicineReviewForm({
  request,
  isOwner = false,
  onClose,
  onConfirmed,
}: {
  request: UnifiedReviewRequest;
  isOwner?: boolean;
  onClose: () => void;
  onConfirmed: (
    medicine: Medicine,
    request: UnifiedReviewRequest,
    hints: PurchaseTransferHints,
  ) => void;
}) {
  const { t } = useT();
  const [pending, startTransition] = useTransition();
  const singleFlight = useSingleFlight();

  const existingMed = request.tenantMedicine ?? null;
  const matches = request.catalogMatches ?? [];
  const hasMultipleCandidates = !existingMed && matches.length > 1;
  const singleMatch = !existingMed && matches.length === 1 ? matches[0] : null;

  const initialPkg = (() => {
    if (existingMed) {
      return {
        isStripBased: Boolean(existingMed.isStripBased),
        stripsPerPack: existingMed.isStripBased
          ? Math.max(2, existingMed.stripsPerPack ?? 2)
          : 1,
        packagingType: normalizePackagingTypeClient(
          existingMed.packagingType,
          existingMed.dosageForm,
          existingMed.isStripBased,
        ),
      };
    }
    if (singleMatch) {
      if (
        "isStripBased" in singleMatch &&
        typeof singleMatch.isStripBased === "boolean"
      ) {
        return {
          isStripBased: singleMatch.isStripBased,
          stripsPerPack: singleMatch.isStripBased
            ? Math.max(2, singleMatch.stripsPerPack ?? 2)
            : 1,
          packagingType: normalizePackagingTypeClient(
            singleMatch.packagingType,
            singleMatch.dosageForm,
            singleMatch.isStripBased,
          ),
        };
      }
      return inferDefaultPackaging({
        nameEn: singleMatch.nameEn,
        nameAr: singleMatch.nameAr,
        dosageForm: singleMatch.dosageForm,
        units: singleMatch.unitsPerPackage ?? 1,
      });
    }
    return inferDefaultPackaging({
      nameEn: request.initialName,
      dosageForm: request.initialDosageForm,
      units: 1,
    });
  })();

  const [selectedCatalogId, setSelectedCatalogId] = useState<string | null>(
    existingMed?.catalogRefId ??
      (singleMatch ? getCatalogId(singleMatch) : null),
  );
  const [brandName, setBrandName] = useState(
    existingMed?.brandName || singleMatch?.nameEn || request.initialName || "",
  );
  const [brandNameAr, setBrandNameAr] = useState(
    existingMed?.brandNameAr || singleMatch?.nameAr || "",
  );
  const [genericName, setGenericName] = useState(
    existingMed?.genericName || "",
  );
  const [activeIngredient, setActiveIngredient] = useState(
    existingMed?.activeIngredient ||
      singleMatch?.activeIngredient ||
      request.initialActiveIngredient ||
      "",
  );
  const [manufacturer, setManufacturer] = useState(
    existingMed?.manufacturer || singleMatch?.manufacturer || "",
  );
  const [dosageForm, setDosageForm] = useState(
    normalizeDosageFormClient(
      existingMed?.dosageForm ||
        singleMatch?.dosageForm ||
        request.initialDosageForm,
    ) || "Tablet",
  );
  const [concentration, setConcentration] = useState(
    existingMed?.concentration ||
      singleMatch?.strength ||
      request.initialStrength ||
      "",
  );
  const [packageSize, setPackageSize] = useState(
    existingMed?.packageSize || "",
  );
  const [barcode, setBarcode] = useState(
    existingMed?.barcode || singleMatch?.barcode || request.barcode || "",
  );
  const [unitOfMeasurement, setUnitOfMeasurement] = useState(
    existingMed?.unitOfMeasurement || "box",
  );
  const [isStripBased, setIsStripBased] = useState<boolean>(
    initialPkg.isStripBased,
  );
  const [stripsPerPack, setStripsPerPack] = useState<string>(
    String(initialPkg.stripsPerPack),
  );
  const [packagingType, setPackagingType] = useState<PackagingType>(
    initialPkg.packagingType,
  );
  const isBarcodeScan = request.source === "barcode_scan";
  const initialPurchaseMajor =
    request.initialPurchasePriceMajor ||
    (existingMed?.defaultPurchasePriceMinor &&
    existingMed.defaultPurchasePriceMinor > 0
      ? minorToInput(existingMed.defaultPurchasePriceMinor)
      : "");
  const initialSellingMajor =
    request.initialSellingPriceMajor ||
    (existingMed?.defaultSellingPriceMinor &&
    existingMed.defaultSellingPriceMinor > 0
      ? minorToInput(existingMed.defaultSellingPriceMinor)
      : singleMatch?.referencePriceMinor && singleMatch.referencePriceMinor > 0
        ? minorToInput(singleMatch.referencePriceMinor)
        : "");

  const [purchasePriceMajor, setPurchasePriceMajor] =
    useState(initialPurchaseMajor);
  const [sellingPriceMajor, setSellingPriceMajor] =
    useState(initialSellingMajor);
  const [scannerPricing, setScannerPricing] = useState<ScannerPricingState>(
    () =>
      initScannerPricingState({
        sellingPriceMajor: initialSellingMajor,
        purchasePriceMajor: initialPurchaseMajor,
      }),
  );
  const [pricingSubmitted, setPricingSubmitted] = useState(false);
  const [stripSellingPriceMajor, setStripSellingPriceMajor] = useState(
    existingMed?.defaultStripSellingPriceMinor &&
      existingMed.defaultStripSellingPriceMinor > 0
      ? minorToInput(existingMed.defaultStripSellingPriceMinor)
      : "",
  );

  const applyCandidateToForm = (c: ReferenceCatalogEntry | OcrCatalogMatch) => {
    setSelectedCatalogId(getCatalogId(c));
    setBrandName(c.nameEn || "");
    setBrandNameAr(c.nameAr || "");
    setActiveIngredient(c.activeIngredient || "");
    setManufacturer(c.manufacturer || "");
    setDosageForm(normalizeDosageFormClient(c.dosageForm) || "Tablet");
    setConcentration(c.strength || "");
    setBarcode(c.barcode || request.barcode || "");
    const nextSelling =
      c.referencePriceMinor && c.referencePriceMinor > 0
        ? minorToInput(c.referencePriceMinor)
        : request.initialSellingPriceMajor || "";
    setSellingPriceMajor(nextSelling);
    setScannerPricing((prev) => updateScannerSellingPrice(prev, nextSelling));

    const inferred =
      "isStripBased" in c && typeof c.isStripBased === "boolean"
        ? {
            isStripBased: c.isStripBased,
            stripsPerPack: c.isStripBased
              ? Math.max(2, c.stripsPerPack ?? 2)
              : 1,
            packagingType: normalizePackagingTypeClient(
              c.packagingType,
              c.dosageForm,
              c.isStripBased,
            ),
          }
        : inferDefaultPackaging({
            nameEn: c.nameEn,
            nameAr: c.nameAr,
            dosageForm: c.dosageForm,
            units: c.unitsPerPackage ?? 1,
          });
    setIsStripBased(inferred.isStripBased);
    setStripsPerPack(String(inferred.stripsPerPack));
    setPackagingType(inferred.packagingType);
  };

  const parsedStrips = isStripBased
    ? Math.max(2, parseInt(stripsPerPack, 10) || 2)
    : 1;
  const effectiveSellingInput = isBarcodeScan
    ? scannerPricing.sellingPriceMajor
    : sellingPriceMajor;
  const previewPackSellMinor = effectiveSellingInput.trim()
    ? (parseMinor(effectiveSellingInput) ?? 0)
    : 0;
  const previewStripSellMinor = isStripBased
    ? computeStripPriceMinor(
        previewPackSellMinor,
        parsedStrips,
        stripSellingPriceMajor.trim()
          ? (parseMinor(stripSellingPriceMajor) ?? null)
          : null,
      )
    : previewPackSellMinor;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasMultipleCandidates && !selectedCatalogId && !brandName.trim()) {
      notify.error(t("catalog.selectCandidateFirst"));
      return;
    }
    if (brandName.trim().length < 2) {
      notify.error(t("val.name"));
      return;
    }
    if (isStripBased && (parseInt(stripsPerPack, 10) || 0) < 2) {
      notify.error(t("packaging.stripsMinError"));
      return;
    }

    const scannerValidation = isBarcodeScan
      ? validateScannerPricing(scannerPricing)
      : null;
    if (isBarcodeScan && (!scannerValidation?.valid || !scannerValidation.resolved)) {
      setPricingSubmitted(true);
      const errKey = getScannerPricingErrorKey(
        scannerValidation?.errorCode ?? null,
      );
      notify.error(errKey ? t(errKey) : t("app.errorGeneric"));
      return;
    }

    void singleFlight.run("confirm-link-medicine", () =>
      new Promise<void>((resolve) => {
        startTransition(async () => {
          try {
            const sellingMinor = isBarcodeScan
              ? scannerValidation!.resolved!.sellingPriceMinor
              : sellingPriceMajor.trim()
                ? (parseMinor(sellingPriceMajor) ?? 0)
                : undefined;
            const purchaseMinor = isBarcodeScan
              ? scannerValidation!.resolved!.unitPurchasePriceMinor
              : purchasePriceMajor.trim()
                ? (parseMinor(purchasePriceMajor) ?? 0)
                : undefined;
            const pharmacistDiscountMinor = isBarcodeScan
              ? scannerValidation!.resolved!.pharmacistDiscountMinor
              : undefined;
            const pharmacistDiscountType = isBarcodeScan
              ? scannerValidation!.resolved!.pharmacistDiscountType
              : undefined;
            const pharmacistDiscountPctBps = isBarcodeScan
              ? scannerValidation!.resolved!.discountPctBps
              : undefined;
            const stripSellMinor =
              isStripBased && stripSellingPriceMajor.trim()
                ? (parseMinor(stripSellingPriceMajor) ?? null)
                : null;

            const res = await confirmLinkCatalogMedicineAction({
              existingMedicineId: existingMed?._id || undefined,
              catalogRefId: selectedCatalogId || undefined,
              brandName: brandName.trim(),
              brandNameAr: brandNameAr.trim() || undefined,
              genericName: genericName.trim() || undefined,
              activeIngredient: activeIngredient.trim() || undefined,
              manufacturer: manufacturer.trim() || undefined,
              dosageForm: dosageForm.trim() || undefined,
              concentration: concentration.trim() || undefined,
              packageSize: packageSize.trim() || undefined,
              unitOfMeasurement: unitOfMeasurement.trim() || "box",
              isStripBased,
              stripsPerPack: isStripBased ? parsedStrips : 1,
              packagingType,
              defaultPurchasePriceMinor: purchaseMinor,
              defaultSellingPriceMinor: sellingMinor,
              ...(isBarcodeScan
                ? {
                    pricingSource: "barcode_scan" as const,
                    pharmacistDiscountMinor,
                    pharmacistDiscountType,
                    pharmacistDiscountPctBps,
                  }
                : {}),
              defaultStripSellingPriceMinor: stripSellMinor,
              barcode: barcode.trim() || undefined,
            });
            if (!res.ok) {
              notify.apiError(res.error);
              return;
            }
            const { medicine, created } = res.data.data;
            notify.success(
              created
                ? t("catalog.confirmedCreated")
                : t("catalog.confirmedLinked"),
            );
            if (isBarcodeScan && scannerValidation?.resolved) {
              const resolved = scannerValidation.resolved;
              onConfirmed(medicine, request, {
                purchasePriceMajor: minorToInput(
                  resolved.unitPurchasePriceMinor,
                ),
                sellingPriceMajor: minorToInput(resolved.sellingPriceMinor),
                discountInput:
                  scannerPricing.discountMode === "percent"
                    ? formatRate(resolved.discountPctBps)
                    : minorToInput(resolved.pharmacistDiscountMinor),
                discountMode: scannerPricing.discountMode,
                activePricingInput: scannerPricing.activeInput ?? "purchase",
                pricingSource: "barcode_scan",
              });
            } else {
              onConfirmed(medicine, request, {
                purchasePriceMajor: purchasePriceMajor.trim(),
                sellingPriceMajor: sellingPriceMajor.trim(),
                pricingSource: "ocr_item",
              });
            }
            onClose();
          } finally {
            resolve();
          }
        });
      }),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {existingMed ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs text-emerald-900 dark:text-emerald-200">
          <FiCheckCircle className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-0.5">
            <div className="font-bold">{t("catalog.matchedFromPharmacy")}</div>
            <div>{t("catalog.reviewConfirmHint")}</div>
          </div>
        </div>
      ) : hasMultipleCandidates ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/15 p-3 text-xs text-amber-900 dark:text-amber-200">
          <FiAlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1">
            <div className="font-bold">
              {t("catalog.ambiguousTitle", { count: matches.length })}
            </div>
            <div>{t("catalog.ambiguousHint")}</div>
          </div>
        </div>
      ) : matches.length === 1 ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs text-emerald-900 dark:text-emerald-200">
          <FiDatabase className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-0.5">
            <div className="font-bold">{t("catalog.matchedFromRef")}</div>
            <div>{t("catalog.reviewConfirmHint")}</div>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/40 bg-sky-500/15 p-3 text-xs text-sky-900 dark:text-sky-200">
          <FiLayers className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-0.5">
            <div className="font-bold">{t("catalog.notFoundRefTitle")}</div>
            <div>{t("catalog.reviewConfirmHint")}</div>
          </div>
        </div>
      )}

      {request.warnings && request.warnings.length > 0 && (
        <div className="space-y-1 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          {request.warnings.map((w, i) => (
            <div key={i}>• {w}</div>
          ))}
        </div>
      )}

      {hasMultipleCandidates && (
        <div className="space-y-2">
          <div className="text-xs font-bold text-foreground">
            {t("catalog.chooseCandidate")} *
          </div>
          <div className="grid max-h-56 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
            {matches.map((c) => {
              const cid = getCatalogId(c);
              const active = selectedCatalogId === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => applyCandidateToForm(c)}
                  className={`cursor-pointer rounded-xl border p-3 text-start transition ${
                    active
                      ? "border-main-color bg-main-color/10 ring-2 ring-main-color/30"
                      : "border-border bg-card hover:border-main-color/50 hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-foreground">
                        {c.nameEn}
                      </div>
                      {c.nameAr && (
                        <div className="truncate text-[11px] text-muted-foreground">
                          {c.nameAr}
                        </div>
                      )}
                    </div>
                    {active && (
                      <FiCheckCircle className="size-4 shrink-0 text-main-color" />
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    {c.activeIngredient && <span>{c.activeIngredient}</span>}
                    {c.manufacturer && <span>• {c.manufacturer}</span>}
                    {c.referencePriceMinor ? (
                      <span className="font-semibold text-foreground">
                        <Money minor={c.referencePriceMinor} />
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold">
            {t("medicine.brandName")} *
          </label>
          <input
            required
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">
            {t("medicine.brandNameAr")}
          </label>
          <input
            value={brandNameAr}
            onChange={(e) => setBrandNameAr(e.target.value)}
            className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">
            {t("medicine.activeIngredient")}
          </label>
          <input
            value={activeIngredient}
            onChange={(e) => setActiveIngredient(e.target.value)}
            className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">
            {t("medicine.manufacturer")}
          </label>
          <input
            value={manufacturer}
            onChange={(e) => setManufacturer(e.target.value)}
            className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">
            {t("medicine.dosageForm")}
          </label>
          <select
            value={dosageForm}
            onChange={(e) => {
              const nextForm = e.target.value;
              setDosageForm(nextForm);
              const inferred = inferDefaultPackaging({
                nameEn: brandName,
                nameAr: brandNameAr,
                dosageForm: nextForm,
                units: parsedStrips,
              });
              if (!inferred.isStripBased && isStripBased && nextForm.trim()) {
                // Auto-clear strip mode if user switches form to Cream/Ointment/Suppository/Syrup/etc.
                setIsStripBased(false);
                setStripsPerPack("1");
                setPackagingType(inferred.packagingType);
              } else if (!inferred.isStripBased && inferred.packagingType !== "whole_pack") {
                setPackagingType(inferred.packagingType);
              }
            }}
            className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
          >
            {getDosageFormOptions(t).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">
            {t("medicine.concentration")}
          </label>
          <input
            value={concentration}
            onChange={(e) => setConcentration(e.target.value)}
            className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">
            {t("medicine.barcode")}
          </label>
          <input
            dir="ltr"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            className="h-9 w-full rounded-xl border border-input bg-background px-3 font-mono text-xs outline-none focus:border-ring"
          />
        </div>
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("medicine.packageSize")}
            </label>
            <input
              value={packageSize}
              onChange={(e) => setPackageSize(e.target.value)}
              placeholder="e.g. 30 tabs"
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("medicine.unit")}
            </label>
            <input
              value={unitOfMeasurement}
              onChange={(e) => setUnitOfMeasurement(e.target.value)}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
            />
          </div>
        </div>
      </div>

      {/* Strip-Based Packaging Configuration */}
      <div className="space-y-3 rounded-xl border border-border bg-muted/25 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <FiPackage className="size-4 text-main-color" />
            {t("packaging.sectionTitle")}
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={isStripBased}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsStripBased(checked);
                if (checked) {
                  setStripsPerPack((prev) =>
                    (parseInt(prev, 10) || 1) >= 2 ? prev : "2",
                  );
                  setPackagingType("strip_pack");
                } else {
                  setStripsPerPack("1");
                  setStripSellingPriceMajor("");
                  setPackagingType("whole_pack");
                }
              }}
              className="size-4 rounded"
            />
            {t("packaging.isStripBased")}
          </label>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              {t("packaging.type")}
            </label>
            <select
              value={packagingType}
              onChange={(e) =>
                setPackagingType(e.target.value as PackagingType)
              }
              className="h-9 w-full rounded-xl border border-input bg-background px-2 text-xs outline-none"
            >
              {getPackagingTypeOptions(t).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              {t("packaging.stripsPerPack")}
            </label>
            <input
              type="number"
              min={isStripBased ? 2 : 1}
              max={100}
              disabled={!isStripBased}
              value={isStripBased ? stripsPerPack : "1"}
              onChange={(e) => setStripsPerPack(e.target.value)}
              className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-xs disabled:opacity-60"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              {t("packaging.stripPriceOverride")}
            </label>
            <input
              type="text"
              dir="ltr"
              inputMode="decimal"
              disabled={!isStripBased}
              placeholder={
                isStripBased && previewPackSellMinor > 0
                  ? minorToInput(
                      computeStripPriceMinor(
                        previewPackSellMinor,
                        parsedStrips,
                      ),
                    )
                  : "—"
              }
              value={isStripBased ? stripSellingPriceMajor : ""}
              onChange={(e) => setStripSellingPriceMajor(e.target.value)}
              className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-xs disabled:opacity-60"
            />
          </div>
        </div>
        {isStripBased && previewPackSellMinor > 0 && (
          <div className="text-[11px] text-muted-foreground">
            {t("packaging.calculatedStripPrice")}:{" "}
            <strong className="text-foreground">
              <Money minor={previewStripSellMinor} />
            </strong>
          </div>
        )}
      </div>

      {/* Purchase & Selling Price Section */}
      {isBarcodeScan ? (
        <div className="space-y-3">
          <ScannerPricingFields
            value={scannerPricing}
            onChange={setScannerPricing}
            showErrors={pricingSubmitted}
            showRank={isOwner}
          />
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("medicine.genericName")}
            </label>
            <input
              value={genericName}
              onChange={(e) => setGenericName(e.target.value)}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("purchase.purchasePrice")} ({t("packaging.perPack")})
            </label>
            <input
              type="text"
              dir="ltr"
              inputMode="decimal"
              placeholder="0.00"
              value={purchasePriceMajor}
              onChange={(e) => setPurchasePriceMajor(e.target.value)}
              className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("purchase.sellingPrice")} ({t("packaging.perPack")})
            </label>
            <input
              type="text"
              dir="ltr"
              inputMode="decimal"
              placeholder="0.00"
              value={sellingPriceMajor}
              onChange={(e) => setSellingPriceMajor(e.target.value)}
              className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {t("medicine.genericName")}
            </label>
            <input
              value={genericName}
              onChange={(e) => setGenericName(e.target.value)}
              className="h-9 w-full rounded-xl border border-input bg-background px-3 text-xs outline-none focus:border-ring"
            />
          </div>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        {t("catalog.noStockIncreaseNote")}
      </p>

      <div className="flex justify-end gap-2 border-t border-border pt-3">
        <AppButton type="button" variant="outline" onClick={onClose}>
          {t("app.cancel")}
        </AppButton>
        <AppButton
          type="submit"
          loading={pending}
          disabled={hasMultipleCandidates && !selectedCatalogId}
        >
          <FiCheckCircle className="size-4" />
          {t("catalog.confirmAndLink")}
        </AppButton>
      </div>
    </form>
  );
}

export default function UnifiedMedicineReviewModal({
  open,
  request,
  isOwner = false,
  onClose,
  onConfirmed,
}: {
  open: boolean;
  request: UnifiedReviewRequest | null;
  isOwner?: boolean;
  onClose: () => void;
  onConfirmed: (
    medicine: Medicine,
    request: UnifiedReviewRequest,
    hints: PurchaseTransferHints,
  ) => void;
}) {
  const { t } = useT();
  const formKey = request
    ? `${request.source}-${request.rowIndex ?? "scan"}-${request.tenantMedicine?._id ?? "new"}-${request.barcode ?? ""}-${request.initialName ?? ""}-${request.catalogMatches?.length ?? 0}`
    : "empty";

  return (
    <Modal
      open={open && Boolean(request)}
      onClose={onClose}
      title={t("catalog.reviewTitle")}
      size="lg"
    >
      {request && (
        <UnifiedMedicineReviewForm
          key={formKey}
          request={request}
          isOwner={isOwner}
          onClose={onClose}
          onConfirmed={onConfirmed}
        />
      )}
    </Modal>
  );
}
