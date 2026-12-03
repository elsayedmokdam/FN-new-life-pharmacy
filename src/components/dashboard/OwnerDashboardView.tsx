"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  FiAlertTriangle,
  FiBox,
  FiDollarSign,
  FiMapPin,
  FiShoppingBag,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";
import StatCard from "@/components/shared/stat-card/StatCard";
import Money from "@/components/shared/money/Money";
import PeriodFilter, {
  PeriodValue,
} from "@/components/shared/period-filter/PeriodFilter";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import DashboardCharts from "./DashboardCharts";
import { useT } from "@/i18n/LocaleProvider";
import { formatDateTime } from "@/lib/format";
import { useAppSelector } from "@/redux/store/hooks";
import { getOwnerDashboardAction } from "@/services/actions/dashboard.action";
import { notify } from "@/services/utils/helpers/alerts";
import type { OwnerDashboardPayload } from "@/services/types/dashboard_interface";

export default function OwnerDashboardView({
  initial,
}: {
  initial: OwnerDashboardPayload;
}) {
  const { t, locale } = useT();
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  const [data, setData] = useState(initial);
  const [periodVal, setPeriodVal] = useState<PeriodValue>({
    period: "this_month",
  });
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (periodVal.period === "custom" && (!periodVal.from || !periodVal.to))
      return;
    let cancelled = false;
    startTransition(async () => {
      const res = await getOwnerDashboardAction({
        period: periodVal.period,
        from: periodVal.from || undefined,
        to: periodVal.to || undefined,
        branchId: selectedBranchId || undefined,
      });
      if (cancelled) return;
      if (res.ok) setData(res.data.data);
      else notify.apiError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [periodVal, selectedBranchId]);

  const k = data.kpis;

  return (
    <div
      className={`space-y-6 p-4 transition-opacity lg:p-6 ${pending ? "opacity-60" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-medium text-muted-foreground">
          {data.period.from && data.period.to
            ? `${data.period.from} — ${data.period.to}`
            : t(`period.${periodVal.period}`)}
        </div>
        <PeriodFilter value={periodVal} onChange={setPeriodVal} />
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t("dashboard.totalSales")}
          icon={<FiDollarSign className="size-5" />}
          value={<Money minor={k.cashSalesMinor} tone="credit" />}
          hint={t("dashboard.invoicesCount", { count: k.salesCount })}
        />
        <StatCard
          title={t("dashboard.grossProfit")}
          icon={<FiTrendingUp className="size-5" />}
          value={<Money minor={k.grossProfitMinor} tone="deposit" />}
          hint={`${t("dashboard.cogs")}: `}
        />
        <StatCard
          title={t("dashboard.netProfit")}
          icon={<FiTrendingUp className="size-5" />}
          value={<Money minor={k.netProfitMinor} tone="auto" />}
        />
        <StatCard
          title={t("dashboard.inventoryValue")}
          icon={<FiBox className="size-5" />}
          value={<Money minor={k.totalInventoryValueMinor} />}
          hint={t("dashboard.unitsCount", { count: k.totalQuantity })}
        />
        <StatCard
          title={t("dashboard.totalPurchases")}
          icon={<FiShoppingBag className="size-5" />}
          value={<Money minor={k.totalPurchasesMinor} />}
        />
        <StatCard
          title={t("dashboard.totalExpenses")}
          icon={<FiDollarSign className="size-5" />}
          value={<Money minor={k.totalExpensesMinor} tone="debt" />}
        />
        <StatCard
          title={t("dashboard.totalBranches")}
          icon={<FiMapPin className="size-5" />}
          value={<span className="num">{k.totalBranches}</span>}
        />
        <StatCard
          title={t("dashboard.activeEmployees")}
          icon={<FiUsers className="size-5" />}
          value={<span className="num">{k.activeEmployees}</span>}
        />
      </div>

      <DashboardCharts charts={data.charts} />

      {/* Alerts & Analytics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold">{t("dashboard.topSelling")}</h3>
          {data.analytics.topSelling?.length ? (
            <div className="space-y-2">
              {data.analytics.topSelling.map((m) => (
                <div
                  key={m._id}
                  className="flex items-center justify-between gap-2 border-b border-border py-1.5 text-xs last:border-0"
                >
                  <span className="truncate font-semibold">{m.name}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="num text-muted-foreground">
                      ×{m.quantitySold}
                    </span>
                    <Money minor={m.revenueMinor} className="text-xs" />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{t("app.noData")}</p>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <FiAlertTriangle className="size-4 text-amber-500" />
            {t("dashboard.lowStock")} & {t("dashboard.expiringSoon")}
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-amber-500/15 p-3 text-amber-800 dark:text-amber-300">
              <div>{t("dashboard.lowStock")}</div>
              <div className="num mt-1 text-xl font-bold">
                {data.analytics.lowStockCount}
              </div>
            </div>
            <div className="rounded-xl bg-red-500/15 p-3 text-red-700 dark:text-red-300">
              <div>{t("inventory.expiredBucket")}</div>
              <div className="num mt-1 text-xl font-bold">
                {data.analytics.expiryCounts?.expired ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-muted p-3">
              <div className="text-muted-foreground">
                {t("inventory.within30")}
              </div>
              <div className="num mt-1 text-xl font-bold">
                {data.analytics.expiryCounts?.within30Days ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-muted p-3">
              <div className="text-muted-foreground">
                {t("dashboard.deadStock")}
              </div>
              <div className="num mt-1 text-xl font-bold">
                {data.analytics.deadStockCount}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold">
            {t("dashboard.recentDiscrepancies")}
          </h3>
          {data.analytics.recentDiscrepancies?.length ? (
            <div className="space-y-2">
              {data.analytics.recentDiscrepancies.map((h) => (
                <div
                  key={h._id}
                  className="flex items-center justify-between gap-2 border-b border-border py-1.5 text-xs last:border-0"
                >
                  <div>
                    <div className="font-semibold">
                      {h.employeeId?.fullName || "—"} ·{" "}
                      {h.branchId?.name || "—"}
                    </div>
                    <div className="text-muted-foreground">
                      {formatDateTime(h.handedOverAt, locale)}
                    </div>
                  </div>
                  <StatusBadge
                    value={h.differenceMinor < 0 ? "shortage" : "surplus"}
                    label={`${h.differenceMinor > 0 ? "+" : ""}${(h.differenceMinor / 100).toFixed(2)}`}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{t("app.noData")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
