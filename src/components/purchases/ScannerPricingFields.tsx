"use client";

import { FiAlertCircle, FiTag } from "react-icons/fi";
import MedicineRankBadge from "@/components/shared/medicine-rank-badge/MedicineRankBadge";
import { useT } from "@/i18n/LocaleProvider";
import { classifyDiscountRank } from "@/lib/medicineRank";
import {
  getScannerPricingErrorKey,
  getScannerPricingReadOnlySummary,
  updateScannerDiscountInput,
  updateScannerDiscountMode,
  updateScannerPurchasePrice,
  updateScannerSellingPrice,
  validateScannerPricing,
  type ScannerPricingState,
} from "@/lib/scannerPricing";

export interface ScannerPricingFieldsProps {
  value: ScannerPricingState;
  onChange: (next: ScannerPricingState) => void;
  showErrors?: boolean;
  /** Strictly Owner-only visibility for medicine discount rank badges. */
  showRank?: boolean;
}

/**
 * Reusable Barcode Scanner medicine pricing section supporting:
 * 1. Selling Price (Required, > 0)
 * 2. Discount with explicit % / EGP mode selector:
 *    - Percentage (%) mode -> auto-calculates Discount Amount (EGP) & Purchase Price
 *    - Fixed Amount (EGP) mode -> auto-calculates Purchase Price & Discount %
 * 3. Direct Purchase Price -> auto-calculates Discount Amount (EGP) & Discount %
 */
export default function ScannerPricingFields({
  value,
  onChange,
  showErrors = false,
  showRank = false,
}: ScannerPricingFieldsProps) {
  const { t } = useT();

  const validation = validateScannerPricing(value);
  const errorKey = getScannerPricingErrorKey(validation.errorCode);
  const { discountAmountLabel, discountPctLabel } =
    getScannerPricingReadOnlySummary(value);
  const previewRank =
    showRank && validation.valid && validation.resolved
      ? classifyDiscountRank(validation.resolved.discountPctBps)
      : null;

  const isPurchaseManual = value.activeInput === "purchase";
  const isDiscountManual = value.activeInput === "discount";
  const isPercentMode = value.discountMode === "percent";

  const hasTypedAny =
    Boolean(value.sellingPriceMajor.trim()) ||
    Boolean(value.purchasePriceMajor.trim()) ||
    Boolean(value.discountInput.trim());

  const shouldDisplayError =
    !validation.valid &&
    Boolean(errorKey) &&
    (showErrors ||
      (hasTypedAny &&
        validation.errorCode !== "purchase_or_discount_required" &&
        validation.errorCode !== "selling_required"));

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/25 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <FiTag className="size-4 text-main-color" />
          <span>{t("purchase.scannerPricing.sectionTitle")}</span>
        </div>

        {/* Clear Mode Selector: Percentage (%) vs Fixed Amount (EGP) */}
        <div
          role="group"
          aria-label={t("purchase.scannerPricing.discountModeLabel")}
          className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[11px] font-bold"
        >
          <button
            type="button"
            data-testid="scanner-mode-percent"
            aria-pressed={isPercentMode}
            onClick={() => onChange(updateScannerDiscountMode(value, "percent"))}
            className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
              isPercentMode
                ? "bg-main-color text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("purchase.scannerPricing.modePercent")}
          </button>
          <button
            type="button"
            data-testid="scanner-mode-amount"
            aria-pressed={!isPercentMode}
            onClick={() => onChange(updateScannerDiscountMode(value, "amount"))}
            className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
              !isPercentMode
                ? "bg-main-color text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("purchase.scannerPricing.modeAmount")}
          </button>
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground">
        {t("purchase.scannerPricing.helperHint")}
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Selling Price (Required) */}
        <div>
          <label
            htmlFor="scanner-selling-price"
            className="mb-1 flex items-center justify-between gap-1 text-xs font-semibold"
          >
            <span>{t("purchase.scannerPricing.sellingPriceRequired")} *</span>
          </label>
          <input
            id="scanner-selling-price"
            data-testid="scanner-selling-price-input"
            type="text"
            dir="ltr"
            inputMode="decimal"
            placeholder="0.00"
            value={value.sellingPriceMajor}
            onChange={(e) =>
              onChange(updateScannerSellingPrice(value, e.target.value))
            }
            className={`num h-9 w-full rounded-xl border bg-background px-3 text-xs outline-none focus:border-ring ${
              shouldDisplayError && validation.field === "selling"
                ? "border-destructive ring-1 ring-destructive/30"
                : "border-input"
            }`}
          />
        </div>

        {/* Purchase Price (Pharmacist Price) */}
        <div>
          <label
            htmlFor="scanner-purchase-price"
            className="mb-1 flex items-center justify-between gap-1 text-xs font-semibold"
          >
            <span className="truncate">
              {t("purchase.scannerPricing.purchasePriceLabel")}
            </span>
            {isPurchaseManual ? (
              <span
                data-testid="scanner-purchase-mode-badge"
                className="shrink-0 rounded bg-main-color/15 px-1.5 py-0.5 text-[10px] font-bold text-main-color"
              >
                {t("purchase.scannerPricing.enteredBadge")}
              </span>
            ) : isDiscountManual ? (
              <span
                data-testid="scanner-purchase-mode-badge"
                className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
              >
                {t("purchase.scannerPricing.autoBadge")}
              </span>
            ) : null}
          </label>
          <input
            id="scanner-purchase-price"
            data-testid="scanner-purchase-price-input"
            type="text"
            dir="ltr"
            inputMode="decimal"
            placeholder="0.00"
            value={value.purchasePriceMajor}
            onChange={(e) =>
              onChange(updateScannerPurchasePrice(value, e.target.value))
            }
            className={`num h-9 w-full rounded-xl border px-3 text-xs outline-none focus:border-ring ${
              shouldDisplayError &&
              (validation.field === "purchase" ||
                validation.field === "either")
                ? "border-destructive bg-background ring-1 ring-destructive/30"
                : isDiscountManual
                  ? "border-dashed border-main-color/40 bg-muted/40 text-foreground"
                  : isPurchaseManual
                    ? "border-main-color bg-background"
                    : "border-input bg-background"
            }`}
          />
        </div>

        {/* Discount (Percentage % or Fixed EGP Amount) */}
        <div>
          <label
            htmlFor="scanner-discount-input"
            className="mb-1 flex items-center justify-between gap-1 text-xs font-semibold"
          >
            <span className="truncate">
              {isPercentMode
                ? t("purchase.scannerPricing.discountPctInputLabel")
                : t("purchase.scannerPricing.discountAmountLabel")}
            </span>
            {isDiscountManual ? (
              <span
                data-testid="scanner-discount-mode-badge"
                className="shrink-0 rounded bg-main-color/15 px-1.5 py-0.5 text-[10px] font-bold text-main-color"
              >
                {t("purchase.scannerPricing.enteredBadge")}
              </span>
            ) : isPurchaseManual ? (
              <span
                data-testid="scanner-discount-mode-badge"
                className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
              >
                {t("purchase.scannerPricing.autoBadge")}
              </span>
            ) : null}
          </label>
          <input
            id="scanner-discount-input"
            data-testid="scanner-discount-input"
            type="text"
            dir="ltr"
            inputMode="decimal"
            placeholder={isPercentMode ? "0.00%" : "0.00"}
            value={value.discountInput}
            onChange={(e) =>
              onChange(updateScannerDiscountInput(value, e.target.value))
            }
            className={`num h-9 w-full rounded-xl border px-3 text-xs outline-none focus:border-ring ${
              shouldDisplayError &&
              (validation.field === "discount" ||
                validation.field === "either")
                ? "border-destructive bg-background ring-1 ring-destructive/30"
                : isPurchaseManual
                  ? "border-dashed border-main-color/40 bg-muted/40 text-foreground"
                  : isDiscountManual
                    ? "border-main-color bg-background"
                    : "border-input bg-background"
            }`}
          />
        </div>
      </div>

      {/* Read-only live breakdown showing BOTH Discount Amount (EGP) and Discount Percentage (%) */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1">
          <span className="text-muted-foreground">
            {t("purchase.scannerPricing.discountAmountReadOnly")}:
          </span>
          <span
            data-testid="scanner-discount-amount-readonly"
            className="num font-bold text-foreground"
          >
            {discountAmountLabel}
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1">
          <span className="text-muted-foreground">
            {t("purchase.scannerPricing.discountPctReadOnly")}:
          </span>
          <span
            data-testid="scanner-discount-pct-readonly"
            className="num font-bold text-main-color"
          >
            {discountPctLabel}
          </span>
        </div>
        {previewRank && validation.resolved && (
          <MedicineRankBadge
            rank={previewRank}
            discountPctBps={validation.resolved.discountPctBps}
            showPercent
          />
        )}
      </div>

      {shouldDisplayError && errorKey && (
        <div
          role="alert"
          data-testid="scanner-pricing-error"
          className="flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-[11px] font-semibold text-destructive"
        >
          <FiAlertCircle className="size-3.5 shrink-0" />
          <span>{t(errorKey)}</span>
        </div>
      )}
    </div>
  );
}
