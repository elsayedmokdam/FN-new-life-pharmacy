"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { FiDownload, FiFileText } from "react-icons/fi";
import SegmentedTabs from "@/components/shared/segmented-tabs/SegmentedTabs";
import PeriodFilter, {
  PeriodValue,
} from "@/components/shared/period-filter/PeriodFilter";
import StatCard from "@/components/shared/stat-card/StatCard";
import Money from "@/components/shared/money/Money";
import DataTable, { Column } from "@/components/shared/data-table/DataTable";
import AppButton from "@/components/shared/app-button/AppButton";
import { useT } from "@/i18n/LocaleProvider";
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
];

export default function ReportsView({ initial }: { initial: ReportPayload }) {
  const { t, locale } = useT();
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);

  const [kind, setKind] = useState<ReportKind>("profit");
  const [periodVal, setPeriodVal] = useState<PeriodValue>({
    period: "this_month",
  });
  const [data, setData] = useState<ReportPayload>(initial);
  const [pending, startTransition] = useTransition();
  const [exporting, setExporting] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (periodVal.period === "custom" && (!periodVal.from || !periodVal.to))
      return;
    startTransition(async () => {
      const res = await getReportAction(kind, {
        period: periodVal.period,
        from: periodVal.from || undefined,
        to: periodVal.to || undefined,
        branchId: selectedBranchId || undefined,
        lang: locale,
      });
      if (res.ok) setData(res.data.data);
      else notify.apiError(res.error);
    });
  }, [kind, periodVal, selectedBranchId, locale]);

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
    <div className="space-y-5 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodFilter value={periodVal} onChange={setPeriodVal} />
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

      <DataTable
        columns={dynamicCols}
        rows={data.rows ?? []}
        rowKey={(r, ) => JSON.stringify(r)}
        loading={pending}
      />
    </div>
  );
}
