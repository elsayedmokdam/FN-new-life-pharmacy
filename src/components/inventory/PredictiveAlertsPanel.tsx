"use client";

import { useState } from "react";
import { FiBarChart2, FiClock, FiRefreshCw } from "react-icons/fi";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import TablePagination from "@/components/shared/table-pagination/TablePagination";
import SearchInput from "@/components/shared/search-input/SearchInput";
import FilterSelect from "@/components/shared/filter-select/FilterSelect";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import AppButton from "@/components/shared/app-button/AppButton";
import FeatureUpgradeNotice from "@/components/shared/feature-gate/FeatureUpgradeNotice";
import MedicineForecastDetailModal from "./MedicineForecastDetailModal";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { useSubscriptionFeature } from "@/hooks/useSubscriptionFeature";
import { invalidateAfterMutation } from "@/lib/cacheInvalidation";
import { formatDate, formatDateTime } from "@/lib/format";
import { useAppSelector } from "@/redux/store/hooks";
import {
  getForecastsAction,
  getForecastSummaryAction,
  recalculateForecastsAction,
} from "@/services/actions/inventory.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { Paginated } from "@/services/types/api_interface";
import type {
  ForecastAlertLevel,
  ForecastDataQuality,
  ForecastSummaryPayload,
  StockForecastRow,
} from "@/services/types/inventory_interface";

export default function PredictiveAlertsPanel({
  isOwner,
  branchIdOverride,
}: {
  isOwner: boolean;
  branchIdOverride?: string;
}) {
  const { t, locale } = useT();
  const forecastAccess = useSubscriptionFeature("inventoryForecasting", {
    requireWrite: false,
  });
  const branches = useAppSelector((s) => s.user.branches);
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const [branchFilter, setBranchFilter] = useState(
    branchIdOverride ?? selectedBranchId ?? "",
  );
  const [alertFilter, setAlertFilter] = useState<string>("alerts_only");
  const [qualityFilter, setQualityFilter] = useState<string>("");
  const [needsReorderOnly, setNeedsReorderOnly] = useState(false);
  const [sortBy, setSortBy] = useState<
    "urgency" | "daysRemaining" | "avgDailySales" | "stock" | "reorder"
  >("urgency");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [recalculating, setRecalculating] = useState(false);
  const [detailTarget, setDetailTarget] = useState<{
    branchId: string;
    medicineId: string;
  } | null>(null);

  const effectiveBranchId = branchFilter || selectedBranchId || undefined;

  const summaryQuery = useCachedQuery<ForecastSummaryPayload>({
    domain: "inventory:forecast-summary",
    params: { branchId: effectiveBranchId },
    tags: ["inventory"],
    staleTimeMs: 45_000,
    gcTimeMs: 240_000,
    enabled: forecastAccess.allowed,
    fetcher: async () => {
      const res = await getForecastSummaryAction({
        branchId: effectiveBranchId,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const listQuery = useCachedQuery<Paginated<StockForecastRow>>({
    domain: "inventory:forecasts",
    params: {
      page,
      limit: 25,
      branchId: effectiveBranchId,
      alertLevel:
        alertFilter && alertFilter !== "alerts_only"
          ? (alertFilter as ForecastAlertLevel)
          : undefined,
      alertsOnly: alertFilter === "alerts_only" ? "true" : undefined,
      dataQuality: qualityFilter
        ? (qualityFilter as ForecastDataQuality)
        : undefined,
      needsReorder: needsReorderOnly ? "true" : undefined,
      search: search.trim() || undefined,
      sortBy,
    },
    tags: ["inventory"],
    staleTimeMs: 45_000,
    gcTimeMs: 240_000,
    enabled: forecastAccess.allowed,
    fetcher: async () => {
      const res = await getForecastsAction({
        page,
        limit: 25,
        branchId: effectiveBranchId,
        alertLevel:
          alertFilter && alertFilter !== "alerts_only"
            ? (alertFilter as ForecastAlertLevel)
            : undefined,
        alertsOnly: alertFilter === "alerts_only" ? "true" : undefined,
        dataQuality: qualityFilter
          ? (qualityFilter as ForecastDataQuality)
          : undefined,
        needsReorder: needsReorderOnly ? "true" : undefined,
        search: search.trim() || undefined,
        sortBy,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await recalculateForecastsAction({
        branchId: effectiveBranchId,
      });
      if (!res.ok) return notify.apiError(res.error);
      notify.success(t("forecast.recalculated"));
      invalidateAfterMutation("inventory_mutated");
      void summaryQuery.refetch({ force: true });
      void listQuery.refetch({ force: true });
    } finally {
      setRecalculating(false);
    }
  };

  const counts = summaryQuery.data?.counts;
  const rows = listQuery.data?.data ?? [];

  const columns: Column<StockForecastRow>[] = [
    {
      key: "medicine",
      header: t("pos.medicine"),
      cell: (r) => (
        <div className="min-w-0">
          <div className="truncate font-semibold text-foreground">
            {r.medicine?.brandName || "—"}
          </div>
          <div className="truncate text-[11px] text-muted-foreground">
            {[r.medicine?.brandNameAr, r.medicine?.concentration]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      ),
    },
    {
      key: "branch",
      header: t("purchase.branch"),
      cell: (r) => r.branch?.name || "—",
    },
    {
      key: "sellableStock",
      header: t("forecast.sellableStock"),
      align: "end",
      cell: (r) => (
        <div className="text-end">
          <div className="num font-bold">{r.availableSellableStock}</div>
          {r.isStripBased && r.stripsPerPack >= 2 && (
            <div className="num text-[10px] text-muted-foreground">
              {r.availableCompletePacks ?? 0} {t("forecast.packsUnit")}
              {(r.availableLooseStrips ?? 0) > 0
                ? ` + ${r.availableLooseStrips}`
                : ""}
            </div>
          )}
          {r.confirmedIncomingStock > 0 && (
            <div className="num text-[10px] font-semibold text-sky-600 dark:text-sky-400">
              +{r.confirmedIncomingStock} {t("forecast.incomingStock")}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "avgDaily",
      header: t("forecast.avgDaily"),
      align: "end",
      cell: (r) => (
        <div className="num text-end">
          <div className="font-semibold">{r.avgDailySales}</div>
          <div className="text-[10px] text-muted-foreground">
            {r.avgMonthlySales}/30{t("forecast.daysUnit")}
          </div>
        </div>
      ),
    },
    {
      key: "estDays",
      header: t("forecast.estDaysRemaining"),
      align: "end",
      cell: (r) => (
        <div className="text-end">
          <div className="num font-bold">
            {r.predictedDaysRemaining !== null
              ? `~${r.predictedDaysRemaining} ${t("forecast.daysUnit")}`
              : "—"}
          </div>
          <div className="text-[10px] text-muted-foreground">
            {r.predictedStockoutDate
              ? formatDate(r.predictedStockoutDate, locale)
              : t(`status.${r.dataQuality}`)}
          </div>
        </div>
      ),
    },
    {
      key: "alertLevel",
      header: t("forecast.alertLevel"),
      cell: (r) => (
        <div className="flex flex-wrap items-center gap-1">
          <StatusBadge value={r.alertLevel} />
          {r.dataQuality !== "sufficient" && (
            <StatusBadge value={r.dataQuality} />
          )}
        </div>
      ),
    },
    {
      key: "reorder",
      header: t("forecast.suggestedReorder"),
      align: "end",
      cell: (r) =>
        r.suggestedReorderUnits > 0 ? (
          <div className="text-end">
            <div className="num font-bold text-main-color">
              {r.suggestedReorderUnits}
              {r.leadTimeApproximate ? " ~" : ""}
            </div>
            {r.isStripBased && r.suggestedReorderPacks > 0 && (
              <div className="num text-[10px] text-muted-foreground">
                ≈ {r.suggestedReorderPacks} {t("forecast.packsUnit")}
              </div>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "actions",
      header: "",
      align: "end",
      cell: (r) => (
        <AppButton
          size="sm"
          variant="outline"
          onClick={() =>
            setDetailTarget({
              branchId: r.branchId,
              medicineId: r.medicineId,
            })
          }
        >
          <FiBarChart2 className="size-3.5" />
          {t("forecast.viewDetails")}
        </AppButton>
      ),
    },
  ];

  const summaryCards: Array<{
    key: string;
    label: string;
    value: number;
    tone: string;
    onClick: () => void;
    active: boolean;
  }> = [
    {
      key: "out_of_stock",
      label: t("status.out_of_stock"),
      value: counts?.outOfStock ?? 0,
      tone: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
      active: alertFilter === "out_of_stock",
      onClick: () => {
        setPage(1);
        setQualityFilter("");
        setAlertFilter(alertFilter === "out_of_stock" ? "alerts_only" : "out_of_stock");
      },
    },
    {
      key: "critical",
      label: t("status.critical"),
      value: counts?.critical ?? 0,
      tone: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25",
      active: alertFilter === "critical",
      onClick: () => {
        setPage(1);
        setQualityFilter("");
        setAlertFilter(alertFilter === "critical" ? "alerts_only" : "critical");
      },
    },
    {
      key: "warning",
      label: t("status.warning"),
      value: counts?.warning ?? 0,
      tone: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
      active: alertFilter === "warning",
      onClick: () => {
        setPage(1);
        setQualityFilter("");
        setAlertFilter(alertFilter === "warning" ? "alerts_only" : "warning");
      },
    },
    {
      key: "approaching_low",
      label: t("status.approaching_low"),
      value: counts?.approachingLow ?? 0,
      tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
      active: alertFilter === "approaching_low",
      onClick: () => {
        setPage(1);
        setQualityFilter("");
        setAlertFilter(
          alertFilter === "approaching_low" ? "alerts_only" : "approaching_low",
        );
      },
    },
    {
      key: "insufficient_data",
      label: t("status.insufficient_data"),
      value: counts?.insufficientData ?? 0,
      tone: "bg-muted text-muted-foreground border-border",
      active: qualityFilter === "insufficient_data",
      onClick: () => {
        setPage(1);
        setAlertFilter("");
        setQualityFilter(
          qualityFilter === "insufficient_data" ? "" : "insufficient_data",
        );
      },
    },
    {
      key: "needs_reorder",
      label: t("forecast.filterNeedsReorder"),
      value: counts?.needsReorder ?? 0,
      tone: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30",
      active: needsReorderOnly,
      onClick: () => {
        setPage(1);
        setNeedsReorderOnly((v) => !v);
      },
    },
  ];

  if (!forecastAccess.allowed) {
    return (
      <FeatureUpgradeNotice
        title={t("subscription.featureForecasting")}
        reason={forecastAccess.reason}
        isOwner={isOwner}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Header + Last Calculated + Recalculate */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-foreground">
            {t("forecast.title")}
          </h3>
          <p className="text-xs text-muted-foreground">
            {t("forecast.subtitle")}
          </p>
          {summaryQuery.data?.lastCalculatedAt && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <FiClock className="size-3.5" />
              <span>
                {t("forecast.lastCalculated")}:{" "}
                {formatDateTime(summaryQuery.data.lastCalculatedAt, locale)}
              </span>
            </div>
          )}
        </div>
        {isOwner && (
          <AppButton
            size="sm"
            variant="outline"
            loading={recalculating}
            onClick={() => void handleRecalculate()}
          >
            <FiRefreshCw className="size-3.5" />
            {t("forecast.recalculate")}
          </AppButton>
        )}
      </div>

      {/* Quick Filter Summary Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={card.onClick}
            className={`cursor-pointer rounded-xl border p-3 text-start transition ${card.tone} ${
              card.active ? "ring-2 ring-main-color" : "hover:opacity-90"
            }`}
          >
            <div className="truncate text-[11px] font-semibold">
              {card.label}
            </div>
            <div className="num mt-1 text-xl font-extrabold">{card.value}</div>
          </button>
        ))}
      </div>

      {/* Table + Filters */}
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => `${r.branchId}:${r.medicineId}`}
        loading={listQuery.isLoading || listQuery.isRefreshing}
        storageKey="inventory-forecasts"
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={(v) => {
                setPage(1);
                setSearch(v);
              }}
              placeholder={t("medicine.searchPlaceholder")}
            />
            {branches.length > 1 && (
              <FilterSelect
                value={branchFilter}
                onChange={(v) => {
                  setPage(1);
                  setBranchFilter(v);
                }}
                allLabel={t("app.allBranches")}
                options={branches.map((b) => ({
                  value: b._id,
                  label: b.name,
                }))}
              />
            )}
            <FilterSelect
              value={alertFilter}
              onChange={(v) => {
                setPage(1);
                setAlertFilter(v);
              }}
              allLabel={t("forecast.filterAllLevels")}
              options={[
                { value: "alerts_only", label: t("forecast.filterAlertsOnly") },
                { value: "out_of_stock", label: t("status.out_of_stock") },
                { value: "critical", label: t("status.critical") },
                { value: "warning", label: t("status.warning") },
                {
                  value: "approaching_low",
                  label: t("status.approaching_low"),
                },
                { value: "normal", label: t("status.normal") },
              ]}
            />
            <FilterSelect
              value={qualityFilter}
              onChange={(v) => {
                setPage(1);
                setQualityFilter(v);
              }}
              allLabel={t("app.all")}
              options={[
                {
                  value: "insufficient_data",
                  label: t("forecast.filterInsufficientData"),
                },
                { value: "no_demand", label: t("forecast.filterNoDemand") },
              ]}
            />
            <FilterSelect
              value={sortBy}
              onChange={(v) => {
                setPage(1);
                setSortBy(
                  (v || "urgency") as
                    | "urgency"
                    | "daysRemaining"
                    | "avgDailySales"
                    | "stock"
                    | "reorder",
                );
              }}
              allLabel={t("forecast.sortUrgency")}
              options={[
                { value: "daysRemaining", label: t("forecast.sortDays") },
                { value: "avgDailySales", label: t("forecast.sortDemand") },
                { value: "stock", label: t("forecast.sortStock") },
                { value: "reorder", label: t("forecast.sortReorder") },
              ]}
            />
          </div>
        }
      />

      {listQuery.data?.meta && (
        <TablePagination meta={listQuery.data.meta} onPage={setPage} />
      )}

      <MedicineForecastDetailModal
        open={Boolean(detailTarget)}
        branchId={detailTarget?.branchId ?? null}
        medicineId={detailTarget?.medicineId ?? null}
        isOwner={isOwner}
        onClose={() => setDetailTarget(null)}
        onSettingsUpdated={() => {
          invalidateAfterMutation("inventory_mutated");
          void summaryQuery.refetch({ force: true });
          void listQuery.refetch({ force: true });
        }}
      />
    </div>
  );
}
