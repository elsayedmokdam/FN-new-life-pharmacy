"use client";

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
import CachedDataNotice from "@/components/cache/CachedDataNotice";
import DashboardCharts from "./DashboardCharts";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import {
  usePreservedState,
  useScrollRestoration,
} from "@/hooks/usePreservedState";
import { formatDateTime } from "@/lib/format";
import { usePharmacyBranding } from "@/hooks/usePharmacyBranding";
import { useAppSelector } from "@/redux/store/hooks";
import { getOwnerDashboardAction } from "@/services/actions/dashboard.action";
import type { OwnerDashboardPayload } from "@/services/types/dashboard_interface";

export default function OwnerDashboardView({
  initial,
}: {
  initial: OwnerDashboardPayload;
}) {
  const { t, locale } = useT();
  const branding = usePharmacyBranding();
  const selectedBranchId = useAppSelector((s) => s.ui.selectedBranchId);
  useScrollRestoration("owner-dashboard");

  const [periodVal, setPeriodVal] = usePreservedState<PeriodValue>(
    "dashboard:period",
    { period: "this_month" },
  );

  const isCustomIncomplete =
    periodVal.period === "custom" && (!periodVal.from || !periodVal.to);

  const query = useCachedQuery<OwnerDashboardPayload>({
    domain: "dashboard:owner",
    params: {
      period: periodVal.period,
      from: periodVal.from || undefined,
      to: periodVal.to || undefined,
      branchId: selectedBranchId || undefined,
    },
    tags: ["dashboard"],
    staleTimeMs: 60_000,
    gcTimeMs: 300_000,
    initialData: initial,
    initialParamsMatch: periodVal.period === "this_month",
    enabled: !isCustomIncomplete,
    fetcher: async () => {
      const res = await getOwnerDashboardAction({
        period: periodVal.period,
        from: periodVal.from || undefined,
        to: periodVal.to || undefined,
        branchId: selectedBranchId || undefined,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  const data = query.data ?? initial;
  const pending = query.isLoading || query.isRefreshing;
  const k = data.kpis;

  return (
    <div
      className={`space-y-6 p-4 transition-opacity lg:p-6 ${pending ? "opacity-75" : ""}`}
    >
      {/* Branded Tenant Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex min-w-0 items-center gap-3.5">
          {branding.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={branding.logoUrl}
              alt={branding.displayName}
              className="size-12 shrink-0 rounded-xl border border-border bg-white object-contain p-1 shadow-xs"
            />
          ) : (
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-main-color/15 text-lg font-extrabold text-main-color">
              {branding.displayName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-foreground">
              {branding.displayName}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              {[
                branding.commercialName &&
                branding.commercialName !== branding.displayName
                  ? branding.commercialName
                  : null,
                branding.activeBranch?.name ?? t("app.allBranches"),
                branding.primaryPhone,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <PeriodFilter value={periodVal} onChange={setPeriodVal} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-xs font-medium text-muted-foreground">
            {data.period.from && data.period.to
              ? `${data.period.from} — ${data.period.to}`
              : t(`period.${periodVal.period}`)}
          </div>
          <CachedDataNotice
            isOfflineData={query.isOfflineData}
            isRefreshing={query.isRefreshing}
            showRefreshButton
            onRefresh={() => void query.refetch({ force: true })}
          />
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
