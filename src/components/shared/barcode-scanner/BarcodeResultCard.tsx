"use client";

import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import Money from "@/components/shared/money/Money";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate } from "@/lib/format";
import type {
  BranchStockSnapshot,
  FefoAllocationPreview,
  Medicine,
} from "@/services/types/medicine_interface";

export default function BarcodeResultCard({
  medicine,
  packageUnit,
  conversionFactor = 1,
  branchStock,
  fefoPreview,
}: {
  medicine: Medicine;
  packageUnit?: string | null;
  conversionFactor?: number;
  branchStock?: BranchStockSnapshot | null;
  fefoPreview?: FefoAllocationPreview[];
}) {
  const { t, locale } = useT();
  const unit = packageUnit || medicine.unitOfMeasurement || "box";
  const priceMinor =
    branchStock?.sellingPriceMinor ?? medicine.defaultSellingPriceMinor ?? 0;

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-bold text-foreground">
            {medicine.brandName}
          </div>
          <div className="text-xs text-muted-foreground">
            {medicine.genericName || "—"}
            {medicine.concentration ? ` · ${medicine.concentration}` : ""}
            {medicine.dosageForm ? ` · ${medicine.dosageForm}` : ""}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge value={medicine.scope} />
          <StatusBadge value={medicine.status} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-muted-foreground" dir="ltr">
            {medicine.barcode || "—"}
          </span>
          <span className="rounded-md bg-background px-1.5 py-0.5 font-medium text-foreground">
            {unit}
            {conversionFactor > 1
              ? ` (×${conversionFactor} ${t("scanner.baseUnits")})`
              : ""}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {branchStock && (
            <span className="num text-muted-foreground">
              {t("pos.available")}:{" "}
              <strong className="text-foreground">
                {branchStock.availableQuantity}
              </strong>
            </span>
          )}
          <Money minor={priceMinor * conversionFactor} className="font-bold" />
        </div>
      </div>

      {fefoPreview && fefoPreview.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">
            {t("scanner.fefoNextBatch")}:
          </span>
          {fefoPreview.map((b) => (
            <span
              key={b.batchId}
              className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono"
            >
              {b.batchNumber} · {formatDate(b.expiryDate, locale)} (×{b.quantity})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
