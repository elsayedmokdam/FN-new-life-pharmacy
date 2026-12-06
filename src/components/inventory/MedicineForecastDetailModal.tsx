"use client";

import { useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiBarChart2,
  FiClock,
  FiInfo,
  FiPackage,
  FiSliders,
} from "react-icons/fi";
import Modal from "@/components/shared/modal/Modal";
import AppButton from "@/components/shared/app-button/AppButton";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  getMedicineForecastDetailAction,
  updateMedicineForecastSettingsAction,
} from "@/services/actions/inventory.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { MedicineForecastDetailPayload } from "@/services/types/inventory_interface";

export interface MedicineForecastDetailModalProps {
  open: boolean;
  branchId: string | null;
  medicineId: string | null;
  isOwner: boolean;
  onClose: () => void;
  onSettingsUpdated?: () => void;
}

export default function MedicineForecastDetailModal({
  open,
  branchId,
  medicineId,
  isOwner,
  onClose,
  onSettingsUpdated,
}: MedicineForecastDetailModalProps) {
  const { t, locale } = useT();
  const [saving, setSaving] = useState(false);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [rawDetail, setRawDetail] =
    useState<MedicineForecastDetailPayload | null>(null);

  // Per-medicine forecasting override form state
  const [analysisPeriodDays, setAnalysisPeriodDays] = useState("");
  const [leadTimeDays, setLeadTimeDays] = useState("");
  const [safetyStockDays, setSafetyStockDays] = useState("");
  const [desiredCoverageDays, setDesiredCoverageDays] = useState("");
  const [alertsEnabled, setAlertsEnabled] = useState(true);

  const requestKey =
    open && branchId && medicineId ? `${branchId}:${medicineId}` : null;
  const detail = requestKey && loadedKey === requestKey ? rawDetail : null;
  const loading = Boolean(requestKey && loadedKey !== requestKey);

  useEffect(() => {
    if (!requestKey || !branchId || !medicineId) {
      return;
    }
    let cancelled = false;
    void getMedicineForecastDetailAction(branchId, medicineId).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        notify.apiError(res.error);
        setLoadedKey(requestKey);
        setRawDetail(null);
        return;
      }
      const d = res.data.data;
      setRawDetail(d);
      setLoadedKey(requestKey);
      const ov = d.config.medicineOverrides || {};
      setAnalysisPeriodDays(
        ov.analysisPeriodDays != null ? String(ov.analysisPeriodDays) : "",
      );
      setLeadTimeDays(ov.leadTimeDays != null ? String(ov.leadTimeDays) : "");
      setSafetyStockDays(
        ov.safetyStockDays != null ? String(ov.safetyStockDays) : "",
      );
      setDesiredCoverageDays(
        ov.desiredCoverageDays != null ? String(ov.desiredCoverageDays) : "",
      );
      setAlertsEnabled(ov.alertsEnabled !== false);
    });
    return () => {
      cancelled = true;
    };
  }, [requestKey, branchId, medicineId]);

  const onSaveOverrides = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medicineId || !branchId) return;
    setSaving(true);
    try {
      const toNullableInt = (val: string) =>
        val.trim() === "" ? null : Math.trunc(Number(val));
      const res = await updateMedicineForecastSettingsAction(medicineId, {
        analysisPeriodDays: toNullableInt(analysisPeriodDays),
        leadTimeDays: toNullableInt(leadTimeDays),
        safetyStockDays: toNullableInt(safetyStockDays),
        desiredCoverageDays: toNullableInt(desiredCoverageDays),
        alertsEnabled,
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("app.savedSuccess"));
      onSettingsUpdated?.();

      // Reload fresh detail with new settings applied
      const refreshed = await getMedicineForecastDetailAction(
        branchId,
        medicineId,
      );
      if (refreshed.ok) {
        setRawDetail(refreshed.data.data);
        setLoadedKey(`${branchId}:${medicineId}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const f = detail?.forecast;
  const maxWeeklyQty = Math.max(
    1,
    ...(detail?.weeklyTrend ?? []).map((w) => Math.max(w.rawQty, w.adjustedQty)),
  );
  const unitLabel = f?.isStripBased
    ? t("forecast.stripsUnit")
    : t("forecast.unitsUnit");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        detail
          ? `${t("forecast.detailTitle")} — ${detail.medicine.brandName}`
          : t("forecast.detailTitle")
      }
      size="lg"
    >
      {loading || !detail || !f ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          {t("app.loading")}
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          {/* Header Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3">
            <div>
              <div className="text-sm font-bold text-foreground">
                {detail.medicine.brandName}
                {detail.medicine.brandNameAr
                  ? ` · ${detail.medicine.brandNameAr}`
                  : ""}
              </div>
              <div className="mt-0.5 text-muted-foreground">
                {detail.branch.name}
                {detail.medicine.concentration
                  ? ` · ${detail.medicine.concentration}`
                  : ""}
                {f.isStripBased
                  ? ` · ${f.stripsPerPack} ${t("forecast.stripsUnit")}/${t("forecast.packsUnit")}`
                  : ""}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge value={f.alertLevel} />
              {f.dataQuality !== "sufficient" && (
                <StatusBadge value={f.dataQuality} />
              )}
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <FiClock className="size-3.5" />
                {formatDateTime(f.calculatedAt, locale)}
              </span>
            </div>
          </div>

          {/* Primary KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-3">
              <div className="text-muted-foreground">
                {t("forecast.sellableStock")}
              </div>
              <div className="num mt-1 text-lg font-extrabold text-foreground">
                {f.availableSellableStock}{" "}
                <span className="text-xs font-medium text-muted-foreground">
                  {unitLabel}
                </span>
              </div>
              {f.confirmedIncomingStock > 0 && (
                <div className="mt-0.5 text-[11px] text-sky-600 dark:text-sky-400">
                  +{f.confirmedIncomingStock} {t("forecast.incomingStock")}
                </div>
              )}
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <div className="text-muted-foreground">
                {t("forecast.forecastDaily")}
              </div>
              <div className="num mt-1 text-lg font-extrabold text-foreground">
                {f.forecastedDailyDemand}{" "}
                <span className="text-xs font-medium text-muted-foreground">
                  /{t("forecast.daysUnit")}
                </span>
              </div>
              <div className="num mt-0.5 text-[11px] text-muted-foreground">
                {t("forecast.avgMonthly")}: {f.avgMonthlySales}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <div className="text-muted-foreground">
                {t("forecast.estDaysRemaining")}
              </div>
              <div className="num mt-1 text-lg font-extrabold text-foreground">
                {f.predictedDaysRemaining !== null
                  ? `${f.predictedDaysRemaining} ${t("forecast.daysUnit")}`
                  : "—"}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                {f.predictedStockoutDate
                  ? `${t("forecast.estStockoutDate")}: ${formatDate(f.predictedStockoutDate, locale)}`
                  : t(`status.${f.dataQuality}`)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <div className="text-muted-foreground">
                {t("forecast.suggestedReorder")}
              </div>
              <div className="num mt-1 text-lg font-extrabold text-main-color">
                {f.suggestedReorderUnits > 0
                  ? `${f.suggestedReorderUnits} ${unitLabel}`
                  : "0"}
              </div>
              {f.isStripBased && f.suggestedReorderPacks > 0 && (
                <div className="num mt-0.5 text-[11px] text-muted-foreground">
                  ≈ {f.suggestedReorderPacks} {t("forecast.packsUnit")}
                </div>
              )}
              {f.leadTimeApproximate && f.suggestedReorderUnits > 0 && (
                <div className="mt-0.5 text-[10px] text-amber-600 dark:text-amber-400">
                  {t("forecast.reorderApproximate")}
                </div>
              )}
            </div>
          </div>

          {/* Weekly Net Sales Trend */}
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 font-bold text-foreground">
                <FiBarChart2 className="size-4 text-main-color" />
                {t("forecast.salesTrendTitle")} ({f.analysisPeriodDays}{" "}
                {t("forecast.daysUnit")})
              </h4>
              <span className="num text-[11px] text-muted-foreground">
                {t("forecast.avgDaily")}: {f.avgDailySales} ·{" "}
                {f.activeSaleDays}/{f.observationAgeDays} {t("forecast.daysUnit")}
              </span>
            </div>
            <div className="flex h-32 items-end gap-1.5 overflow-x-auto pb-1">
              {detail.weeklyTrend.map((w) => {
                const heightPct = Math.max(
                  4,
                  Math.round((w.adjustedQty / maxWeeklyQty) * 100),
                );
                return (
                  <div
                    key={w.weekStart}
                    className="flex min-w-[26px] flex-1 flex-col items-center gap-1"
                    title={`${w.weekStart} → ${w.weekEnd}: ${w.rawQty} ${unitLabel}`}
                  >
                    <span className="num text-[10px] font-semibold text-muted-foreground">
                      {w.adjustedQty > 0 ? w.adjustedQty : ""}
                    </span>
                    <div className="flex h-20 w-full items-end justify-center rounded-md bg-muted/40 p-0.5">
                      <div
                        className="w-full rounded-sm bg-main-color/80 transition-all"
                        style={{ height: `${w.adjustedQty > 0 ? heightPct : 0}%` }}
                      />
                    </div>
                    <span className="num text-[9px] text-muted-foreground">
                      {w.weekStart.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
            {f.outliersCappedCount > 0 && (
              <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                <FiInfo className="size-3.5 shrink-0" />
                <span>
                  {t("forecast.outliersCapped", { count: f.outliersCappedCount })}
                </span>
              </div>
            )}
          </div>

          {/* Formula & Reorder Breakdown */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-border bg-card p-4">
              <h4 className="font-bold text-foreground">
                {t("forecast.formulaBreakdown")}
              </h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="text-[10px] text-muted-foreground">
                    {t("forecast.recentRate")}
                  </div>
                  <div className="num mt-0.5 font-bold">
                    {f.bucketRates?.recentDaily ?? 0}
                  </div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="text-[10px] text-muted-foreground">
                    {t("forecast.middleRate")}
                  </div>
                  <div className="num mt-0.5 font-bold">
                    {f.bucketRates?.middleDaily ?? 0}
                  </div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="text-[10px] text-muted-foreground">
                    {t("forecast.oldestRate")}
                  </div>
                  <div className="num mt-0.5 font-bold">
                    {f.bucketRates?.oldestDaily ?? 0}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t("forecast.subtitle")}
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-card p-4">
              <h4 className="flex items-center gap-1.5 font-bold text-foreground">
                <FiPackage className="size-4 text-main-color" />
                {t("forecast.reorderBreakdown")}
              </h4>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="flex justify-between rounded-lg bg-muted/40 px-2.5 py-1.5">
                  <span className="text-muted-foreground">
                    {t("forecast.leadTime")}
                  </span>
                  <span className="num font-bold">
                    {f.effectiveLeadTimeDays} {t("forecast.daysUnit")}
                    {f.leadTimeApproximate ? " (~)" : ""}
                  </span>
                </div>
                <div className="flex justify-between rounded-lg bg-muted/40 px-2.5 py-1.5">
                  <span className="text-muted-foreground">
                    {t("forecast.safetyStock")}
                  </span>
                  <span className="num font-bold">{f.safetyStockUnits}</span>
                </div>
                <div className="flex justify-between rounded-lg bg-muted/40 px-2.5 py-1.5">
                  <span className="text-muted-foreground">
                    {t("forecast.reorderPoint")}
                  </span>
                  <span className="num font-bold">{f.reorderPointUnits}</span>
                </div>
                <div className="flex justify-between rounded-lg bg-muted/40 px-2.5 py-1.5">
                  <span className="text-muted-foreground">
                    {t("forecast.targetStock")}
                  </span>
                  <span className="num font-bold">{f.targetStockUnits}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-800 dark:text-sky-300">
                <FiAlertTriangle className="size-3.5 shrink-0" />
                <span>{t("forecast.reorderAdvisoryOnly")}</span>
              </div>
            </div>
          </div>

          {/* FEFO Batches */}
          {detail.batches.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4">
              <h4 className="mb-2 font-bold text-foreground">
                {t("forecast.sellableBatches")}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-1.5 text-start">
                        {t("purchase.batchNumber")}
                      </th>
                      <th className="py-1.5 text-end">{t("pos.qty")}</th>
                      <th className="py-1.5 text-start">
                        {t("purchase.expiryDate")}
                      </th>
                      <th className="py-1.5 text-end">{t("app.status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {detail.batches.map((b) => (
                      <tr key={b._id}>
                        <td className="py-1.5 font-mono">{b.batchNumber}</td>
                        <td className="num py-1.5 text-end font-semibold">
                          {b.remainingQuantity}
                        </td>
                        <td className="py-1.5">
                          {formatDate(b.expiryDate, locale)}
                        </td>
                        <td className="py-1.5 text-end">
                          <StatusBadge
                            value={b.isSellable ? "sellable" : "expired"}
                            label={
                              b.isSellable
                                ? t("forecast.sellable")
                                : t("forecast.nonSellable")
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Owner-Only Per-Medicine Forecasting Overrides */}
          {isOwner && (
            <form
              onSubmit={onSaveOverrides}
              className="space-y-3 rounded-xl border border-border bg-muted/20 p-4"
            >
              <div className="flex items-center gap-1.5 font-bold text-foreground">
                <FiSliders className="size-4 text-main-color" />
                <span>{t("forecast.medicineConfigTitle")}</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    {t("forecast.analysisPeriodDays")}
                  </label>
                  <input
                    type="number"
                    dir="ltr"
                    min={30}
                    max={180}
                    placeholder={`${detail.config.tenantDefaults.analysisPeriodDays} (${t("forecast.usePharmacyDefault")})`}
                    value={analysisPeriodDays}
                    onChange={(e) => setAnalysisPeriodDays(e.target.value)}
                    className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    {t("forecast.leadTime")}
                  </label>
                  <input
                    type="number"
                    dir="ltr"
                    min={0}
                    max={180}
                    placeholder={
                      detail.config.tenantDefaults.defaultLeadTimeDays != null
                        ? String(detail.config.tenantDefaults.defaultLeadTimeDays)
                        : t("forecast.usePharmacyDefault")
                    }
                    value={leadTimeDays}
                    onChange={(e) => setLeadTimeDays(e.target.value)}
                    className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    {t("forecast.safetyStockDays")}
                  </label>
                  <input
                    type="number"
                    dir="ltr"
                    min={0}
                    max={180}
                    placeholder={String(
                      detail.config.tenantDefaults.defaultSafetyStockDays,
                    )}
                    value={safetyStockDays}
                    onChange={(e) => setSafetyStockDays(e.target.value)}
                    className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                    {t("forecast.desiredCoverageDays")}
                  </label>
                  <input
                    type="number"
                    dir="ltr"
                    min={7}
                    max={365}
                    placeholder={String(
                      detail.config.tenantDefaults.defaultReorderCoverageDays,
                    )}
                    value={desiredCoverageDays}
                    onChange={(e) => setDesiredCoverageDays(e.target.value)}
                    className="num h-9 w-full rounded-xl border border-input bg-background px-3 text-xs"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={alertsEnabled}
                    onChange={(e) => setAlertsEnabled(e.target.checked)}
                    className="size-4 rounded"
                  />
                  <span>{t("forecast.alertsEnabled")}</span>
                </label>
                <AppButton type="submit" size="sm" loading={saving}>
                  {t("app.save")}
                </AppButton>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
