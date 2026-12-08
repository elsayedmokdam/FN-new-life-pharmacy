"use client";

import Link from "next/link";
import {
  FiAlertTriangle,
  FiArrowRight,
  FiBox,
  FiDollarSign,
  FiLayout,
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
import FeatureUpgradeNotice from "@/components/shared/feature-gate/FeatureUpgradeNotice";
import CachedDataNotice from "@/components/cache/CachedDataNotice";
import DashboardCharts from "./DashboardCharts";
import ProfitableMedicinesSection from "./ProfitableMedicinesSection";
import OnboardingChecklistCard from "./OnboardingChecklistCard";
import PlatformAnnouncementsBanner from "@/components/shared/announcements/PlatformAnnouncementsBanner";
import PlatformContactCard from "@/components/shared/platform-contact/PlatformContactCard";
import OwnerDashboardServicesWidget from "@/components/platform-services/OwnerDashboardServicesWidget";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { useSubscriptionFeature } from "@/hooks/useSubscriptionFeature";
import {
  usePreservedState,
  useScrollRestoration,
} from "@/hooks/usePreservedState";
import { formatDate, formatDateTime } from "@/lib/format";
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
  const workspaceVisibility = useAppSelector((s) => s.user.workspaceVisibility);
  const forecastAccess = useSubscriptionFeature("inventoryForecasting", {
    requireWrite: false,
  });
  const hiddenWidgets = new Set(
    workspaceVisibility?.hiddenDashboardWidgets ?? [],
  );
  const showWidget = (key: string) => !hiddenWidgets.has(key);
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
      className={`space-y-4 p-3 transition-opacity lg:p-4 ${pending ? "opacity-75" : ""}`}
    >
      {/* Branded Tenant Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          {branding.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={branding.logoUrl}
              alt={branding.displayName}
              className="size-10 shrink-0 rounded-xl border border-border bg-white object-contain p-1 shadow-xs"
            />
          ) : (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-main-color/15 text-base font-extrabold text-main-color">
              {branding.displayName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-foreground">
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
        <div className="flex flex-wrap items-center gap-2">
          <PeriodFilter value={periodVal} onChange={setPeriodVal} />
          <Link
            href="/owner/settings?tab=workspace"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
            title={t("workspace.title")}
          >
            <FiLayout className="size-3.5 text-primary" />
            <span className="hidden sm:inline">{t("workspace.customizeShort")}</span>
          </Link>
        </div>
      </div>

      {/* Platform Announcements & Progressive Owner Onboarding */}
      <PlatformAnnouncementsBanner />
      {showWidget("onboarding") && <OnboardingChecklistCard />}

      <div className="flex flex-wrap items-center justify-between gap-2">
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
      {showWidget("kpis") && (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
          hint={
            <span className="inline-flex items-center gap-1">
              <span>{t("dashboard.cogs")}:</span>
              <Money minor={k.cogsMinor} />
            </span>
          }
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
      )}

      {showWidget("charts") && <DashboardCharts charts={data.charts} />}

      {/* Alerts & Analytics */}
      {(showWidget("topSelling") ||
        showWidget("lowStockExpiry") ||
        showWidget("recentDiscrepancies")) && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {showWidget("topSelling") && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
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
        )}

        {showWidget("lowStockExpiry") && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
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
        )}

        {showWidget("recentDiscrepancies") && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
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
        )}
      </div>
      )}

      {/* Dedicated Predictive Inventory Alerts Section (Subscription-Gated + Workspace Visibility) */}
      {showWidget("predictiveAlerts") &&
        (forecastAccess.allowed ? (
          data.analytics.predictiveAlerts && (
            <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <FiAlertTriangle className="size-4 text-amber-500" />
                {t("forecast.dashboardSectionTitle")}
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("forecast.subtitle")}
              </p>
            </div>
            <Link
              href="/owner/inventory"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-main-color hover:bg-muted"
            >
              <span>{t("forecast.viewAllForecasts")}</span>
              <FiArrowRight className="size-3.5 rtl:rotate-180" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
            <div className="rounded-xl bg-red-500/15 p-3 text-red-700 dark:text-red-300">
              <div>{t("status.out_of_stock")}</div>
              <div className="num mt-1 text-xl font-extrabold">
                {data.analytics.predictiveAlerts.counts.outOfStock}
              </div>
            </div>
            <div className="rounded-xl bg-red-500/10 p-3 text-red-700 dark:text-red-300">
              <div>{t("status.critical")}</div>
              <div className="num mt-1 text-xl font-extrabold">
                {data.analytics.predictiveAlerts.counts.critical}
              </div>
            </div>
            <div className="rounded-xl bg-amber-500/15 p-3 text-amber-800 dark:text-amber-300">
              <div>{t("status.warning")}</div>
              <div className="num mt-1 text-xl font-extrabold">
                {data.analytics.predictiveAlerts.counts.warning}
              </div>
            </div>
            <div className="rounded-xl bg-sky-500/15 p-3 text-sky-700 dark:text-sky-300">
              <div>{t("status.approaching_low")}</div>
              <div className="num mt-1 text-xl font-extrabold">
                {data.analytics.predictiveAlerts.counts.approachingLow}
              </div>
            </div>
            <div className="rounded-xl bg-teal-500/15 p-3 text-teal-700 dark:text-teal-300">
              <div>{t("forecast.filterNeedsReorder")}</div>
              <div className="num mt-1 text-xl font-extrabold">
                {data.analytics.predictiveAlerts.counts.needsReorder}
              </div>
            </div>
          </div>

          {data.analytics.predictiveAlerts.urgentItems.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 text-start">{t("pos.medicine")}</th>
                    <th className="py-2 text-start">{t("purchase.branch")}</th>
                    <th className="py-2 text-end">
                      {t("forecast.sellableStock")}
                    </th>
                    <th className="py-2 text-end">{t("forecast.avgDaily")}</th>
                    <th className="py-2 text-end">
                      {t("forecast.estDaysRemaining")}
                    </th>
                    <th className="py-2 text-end">
                      {t("forecast.estStockoutDate")}
                    </th>
                    <th className="py-2 text-end">
                      {t("forecast.suggestedReorder")}
                    </th>
                    <th className="py-2 text-end">
                      {t("forecast.alertLevel")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.analytics.predictiveAlerts.urgentItems.map((it) => (
                    <tr key={`${it.branchId}:${it.medicineId}`}>
                      <td className="py-2 font-semibold">
                        {it.medicine?.brandName || "—"}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {it.branch?.name || "—"}
                      </td>
                      <td className="num py-2 text-end font-semibold">
                        {it.availableSellableStock}
                      </td>
                      <td className="num py-2 text-end">{it.avgDailySales}</td>
                      <td className="num py-2 text-end font-bold">
                        {it.predictedDaysRemaining !== null
                          ? `~${it.predictedDaysRemaining} ${t("forecast.daysUnit")}`
                          : "—"}
                      </td>
                      <td className="py-2 text-end text-muted-foreground">
                        {it.predictedStockoutDate
                          ? formatDate(it.predictedStockoutDate, locale)
                          : "—"}
                      </td>
                      <td className="num py-2 text-end font-bold text-main-color">
                        {it.suggestedReorderUnits > 0
                          ? `${it.suggestedReorderUnits}${it.leadTimeApproximate ? " ~" : ""}`
                          : "—"}
                      </td>
                      <td className="py-2 text-end">
                        <StatusBadge value={it.alertLevel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
          )
        ) : (
          <FeatureUpgradeNotice
            title={t("subscription.featureForecasting")}
            reason={forecastAccess.reason}
            isOwner
            compact
          />
        ))}

      {/* Owner-Only Most Profitable Medicines & Rank Analytics (Subscription-Gated + Workspace Visibility) */}
      {showWidget("profitableMedicines") && (
        <ProfitableMedicinesSection
          periodVal={periodVal}
          branchId={selectedBranchId}
        />
      )}

      {/* Platform Services Marketplace Preview (Owner-Only, Not Subscription-Gated) */}
      {showWidget("platformServices") && <OwnerDashboardServicesWidget />}

      {/* Platform Support Quick Contact */}
      {showWidget("platformContact") && (
        <PlatformContactCard variant="compact" />
      )}
    </div>
  );
}
