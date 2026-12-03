"use client";

import { FiAlertTriangle, FiCheckCircle, FiInfo } from "react-icons/fi";
import { useT } from "@/i18n/LocaleProvider";
import type { ParsedBarcodeInfo } from "@/services/types/medicine_interface";

export default function GS1DataPreview({
  parsed,
  compact = false,
}: {
  parsed: ParsedBarcodeInfo;
  compact?: boolean;
}) {
  const { t } = useT();

  const hasIssues =
    parsed.isExpired ||
    parsed.isValidChecksum === false ||
    parsed.errors.length > 0 ||
    parsed.warnings.length > 0;

  return (
    <div
      className={`rounded-xl border p-3 text-xs ${
        parsed.isExpired || parsed.errors.length > 0
          ? "border-red-500/40 bg-red-500/10"
          : hasIssues
            ? "border-amber-500/40 bg-amber-500/10"
            : "border-emerald-500/35 bg-emerald-500/10"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          {parsed.isExpired || parsed.errors.length > 0 ? (
            <FiAlertTriangle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
          ) : hasIssues ? (
            <FiAlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <FiCheckCircle className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          )}
          <span>
            {parsed.isGs1 ? t("scanner.gs1ParsedTitle") : t("medicine.barcode")}
          </span>
        </div>
        <span className="rounded-md bg-background/80 px-1.5 py-0.5 font-mono text-[11px] uppercase text-muted-foreground">
          {parsed.format}
        </span>
      </div>

      <div
        className={`mt-2 grid gap-1.5 font-mono ${
          compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="font-sans text-muted-foreground">
            {t("medicine.barcode")}:
          </span>
          <span className="font-semibold text-foreground" dir="ltr">
            {parsed.barcode || "—"}
          </span>
        </div>

        {parsed.gtin && (
          <div className="flex items-center gap-1.5">
            <span className="font-sans text-muted-foreground">
              {t("scanner.detectedGtin")}:
            </span>
            <span className="text-foreground" dir="ltr">
              {parsed.gtin}
            </span>
          </div>
        )}

        {parsed.batchNumber && (
          <div className="flex items-center gap-1.5">
            <span className="font-sans text-muted-foreground">
              {t("scanner.detectedBatch")}:
            </span>
            <span className="font-semibold text-foreground" dir="ltr">
              {parsed.batchNumber}
            </span>
          </div>
        )}

        {parsed.expiryDate && (
          <div className="flex items-center gap-1.5">
            <span className="font-sans text-muted-foreground">
              {t("scanner.detectedExpiry")}:
            </span>
            <span
              dir="ltr"
              className={`font-semibold ${
                parsed.isExpired
                  ? "text-red-700 dark:text-red-400"
                  : "text-foreground"
              }`}
            >
              {parsed.expiryDate}
            </span>
          </div>
        )}

        {parsed.serialNumber && (
          <div className="flex items-center gap-1.5 sm:col-span-2">
            <span className="font-sans text-muted-foreground">
              {t("scanner.detectedSerial")}:
            </span>
            <span className="truncate text-foreground" dir="ltr">
              {parsed.serialNumber}
            </span>
          </div>
        )}
      </div>

      {parsed.isExpired && (
        <div className="mt-2 flex items-center gap-1.5 font-semibold text-red-700 dark:text-red-300">
          <FiAlertTriangle className="size-3.5 shrink-0" />
          <span>{t("scanner.expiredWarning")}</span>
        </div>
      )}

      {parsed.isValidChecksum === false && (
        <div className="mt-1.5 flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
          <FiInfo className="size-3.5 shrink-0" />
          <span>{t("scanner.invalidChecksum")}</span>
        </div>
      )}

      {parsed.errors.length > 0 && (
        <div className="mt-1.5 space-y-0.5 text-red-700 dark:text-red-300">
          {parsed.errors.map((err, i) => (
            <div key={i}>• {err}</div>
          ))}
        </div>
      )}
    </div>
  );
}
