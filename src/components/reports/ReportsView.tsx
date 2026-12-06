"use client";

import { useState } from "react";
import { FiDownload, FiFileText } from "react-icons/fi";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import PeriodFilter, {
  PeriodValue,
} from "@/components/shared/period-filter/PeriodFilter";
import StatCard from "@/components/shared/stat-card/StatCard";
import Money from "@/components/shared/money/Money";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import AppButton from "@/components/shared/app-button/AppButton";
import CachedDataNotice from "@/components/cache/CachedDataNotice";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import {
  usePreservedState,
  useScrollRestoration,
} from "@/hooks/usePreservedState";
import { useAppSelector } from "@/redux/store/hooks";
import { getReportAction } from "@/services/actions/reports.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { ReportKind } from "@/services/types/enums";
import type { ReportPayload } from "@/services/types/report_interface";

const REPORT_KINDS: ReportKind[] = [
  "profit",
  "sales",
  "purchases",
  "expenses",
  "inventory_valuation",
  "handovers",
  "returns",
  "branch_comparison",
  "staff_performance",
  "delivery_performance",
  "supplier_ledger",
  "attendance",
];

export default function ReportsView({ initial }: { initial: ReportPayload }) {
  const { t, locale } = useT();
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  useScrollRestoration("reports");

  const [kind, setKind] = usePreservedState<ReportKind>("reports:kind", "profit");
  const [periodVal, setPeriodVal] = usePreservedState<PeriodValue>(
    "reports:period",
    { period: "this_month" },
  );
  const [exporting, setExporting] = useState(false);

  const isCustomIncomplete =
    periodVal.period === "custom" && (!periodVal.from || !periodVal.to);

  const query = useCachedQuery<ReportPayload>({
    domain: `reports:${kind}`,
    params: {
      period: periodVal.period,
      from: periodVal.from || undefined,
      to: periodVal.to || undefined,
      branchId: selectedBranchId || undefined,
      lang: locale,
    },
    tags: ["reports"],
    staleTimeMs: 120_000,
    gcTimeMs: 600_000,
    initialData: initial,
    initialParamsMatch: kind === "profit" && periodVal.period === "this_month",
    enabled: !isCustomIncomplete,
    fetcher: async () => {
      const res = await getReportAction(kind, {
        period: periodVal.period,
        from: periodVal.from || undefined,
        to: periodVal.to || undefined,
        branchId: selectedBranchId || undefined,
        lang: locale,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const data = query.data ?? initial;
  const pending = query.isLoading || query.isRefreshing;

  const handleExport = async (format: "pdf" | "excel") => {
    setExporting(true);
    try {
      const qs = new URLSearchParams({
        format,
        report: kind,
        period: periodVal.period,
        lang: locale,
        ...(periodVal.from ? { from: periodVal.from } : {}),
        ...(periodVal.to ? { to: periodVal.to } : {}),
        ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
      });
      const res = await fetch(`/api/reports/export?${qs.toString()}`);
      if (!res.ok) {
        const body = await res
          .json()
          .catch(() => ({ message: t("app.errorGeneric") }));
        notify.error(body.message || t("app.errorGeneric"));
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `newlife-${kind}-${periodVal.period}.${format === "pdf" ? "pdf" : "xlsx"}`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const s = data.summary ?? {};
  const sampleRow = data.rows?.[0];
  const dynamicCols: Column<Record<string, any>>[] = sampleRow
    ? Object.keys(sampleRow)
        .filter((k) => !k.endsWith("Id") && k !== "_id" && k !== "categoryAr")
        .map((k) => {
          const translated = t(`report.col.${k}`);
          return {
            key: k,
            header: translated === `report.col.${k}` ? k : translated,
            cell: (row) => {
              const v = row[k];
              if (k === "category" && locale === "ar" && row.categoryAr) {
                return <span>{row.categoryAr}</span>;
              }
              if (k.endsWith("Minor") && typeof v === "number") {
                return (
                  <Money
                    minor={v}
                    tone={
                      k === "netProfitMinor" ||
                      k === "differenceMinor" ||
                      k === "cashDifferenceMinor"
                        ? "auto"
                        : "default"
                    }
                  />
                );
              }
              if (typeof v === "boolean") {
                return <span>{v ? t("app.yes") : t("app.no")}</span>;
              }
              return <span className="num text-xs">{String(v ?? "—")}</span>;
            },
          };
        })
    : [];

  return (
    <div className="space-y-3.5 p-3 lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <PeriodFilter value={periodVal} onChange={setPeriodVal} />
          <CachedDataNotice
            isOfflineData={query.isOfflineData}
            isRefreshing={query.isRefreshing}
            showRefreshButton
            onRefresh={() => void query.refetch({ force: true })}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <AppButton
            size="sm"
            variant="outline"
            loading={exporting}
            onClick={() => handleExport("pdf")}
          >
            <FiFileText className="size-4" />
            {t("app.exportPdf")}
          </AppButton>
          <AppButton
            size="sm"
            loading={exporting}
            onClick={() => handleExport("excel")}
          >
            <FiDownload className="size-4" />
            {t("app.exportExcel")}
          </AppButton>
        </div>
      </div>

      <SegmentedTabs
        value={kind}
        onChange={setKind}
        options={REPORT_KINDS.map((rk) => ({
          value: rk,
          label: t(`report.${rk}`),
        }))}
      />

      {kind === "profit" ? (
        <div className="space-y-4">
          {/* Section 1: Profit & Loss */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              {t("report.section.pnl")}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title={t("report.metric.grossSales")}
                value={<Money minor={s.grossSalesMinor ?? 0} tone="credit" />}
              />
              <StatCard
                title={t("report.metric.salesReturns")}
                value={
                  <Money
                    minor={s.salesReturnsMinor ?? s.cashRefundsMinor ?? 0}
                    tone="debt"
                  />
                }
              />
              <StatCard
                title={t("report.metric.netSales")}
                value={<Money minor={s.netSalesRevenueMinor ?? 0} tone="credit" />}
              />
              <StatCard
                title={t("report.metric.cogs")}
                value={<Money minor={s.cogsMinor ?? 0} />}
              />
              <StatCard
                title={t("dashboard.grossProfit")}
                value={<Money minor={s.grossProfitMinor ?? 0} tone="deposit" />}
              />
              <StatCard
                title={t("report.metric.operatingExpenses")}
                value={
                  <Money minor={s.operatingExpensesMinor ?? 0} tone="debt" />
                }
              />
              <StatCard
                title={t("report.metric.employeeCompensation")}
                value={
                  <Money
                    minor={s.employeeCompensationExpensesMinor ?? 0}
                    tone="debt"
                  />
                }
              />
              <StatCard
                title={t("report.metric.otherExpenses")}
                value={
                  <Money minor={s.otherCashExpensesMinor ?? 0} tone="debt" />
                }
              />
              <StatCard
                title={t("report.metric.netOperatingProfit")}
                value={
                  <Money
                    minor={s.netOperatingProfitMinor ?? s.netProfitMinor ?? 0}
                    tone="auto"
                  />
                }
              />
            </div>
          </div>

          {/* Section 2: Liabilities & Pending Collections */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              {t("report.section.liabilities")}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard
                title={t("report.metric.supplierLiabilities")}
                value={
                  <Money
                    minor={s.supplierOutstandingLiabilitiesMinor ?? 0}
                    tone="debt"
                  />
                }
              />
              <StatCard
                title={t("report.metric.employeeLiabilities")}
                value={
                  <Money
                    minor={s.employeeOutstandingLiabilitiesMinor ?? 0}
                    tone="debt"
                  />
                }
              />
              <StatCard
                title={t("report.metric.pendingDeliveries")}
                value={
                  <Money
                    minor={s.pendingDeliveryCollectionsMinor ?? 0}
                    tone="credit"
                  />
                }
              />
            </div>
          </div>

          {/* Section 3: Actual Cash Movements */}
          {s.actualCashMovements && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {t("report.section.cashMovements")}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <StatCard
                  title={t("report.metric.totalCashIn")}
                  value={
                    <Money
                      minor={s.actualCashMovements.totalCashInMinor ?? 0}
                      tone="deposit"
                    />
                  }
                />
                <StatCard
                  title={t("report.metric.totalCashOut")}
                  value={
                    <Money
                      minor={s.actualCashMovements.totalCashOutMinor ?? 0}
                      tone="withdrawal"
                    />
                  }
                />
                <StatCard
                  title={t("report.metric.netCashFlow")}
                  value={
                    <Money
                      minor={s.actualCashMovements.netCashFlowMinor ?? 0}
                      tone="auto"
                    />
                  }
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {s.cashSalesMinor !== undefined && (
            <StatCard
              title={t("dashboard.totalSales")}
              value={<Money minor={s.cashSalesMinor} tone="credit" />}
            />
          )}
          {s.grossProfitMinor !== undefined && (
            <StatCard
              title={t("dashboard.grossProfit")}
              value={<Money minor={s.grossProfitMinor} tone="deposit" />}
            />
          )}
          {s.netProfitMinor !== undefined && (
            <StatCard
              title={t("dashboard.netProfit")}
              value={<Money minor={s.netProfitMinor} tone="auto" />}
            />
          )}
          {s.totalExpensesMinor !== undefined && (
            <StatCard
              title={t("dashboard.totalExpenses")}
              value={<Money minor={s.totalExpensesMinor} tone="debt" />}
            />
          )}
          {s.totalInventoryValueMinor !== undefined && (
            <StatCard
              title={t("dashboard.inventoryValue")}
              value={<Money minor={s.totalInventoryValueMinor} />}
            />
          )}
        </div>
      )}

      <DataTable
        columns={dynamicCols}
        rows={data.rows ?? []}
        rowKey={(r, ) => JSON.stringify(r)}
        loading={pending}
      />
    </div>
  );
}
