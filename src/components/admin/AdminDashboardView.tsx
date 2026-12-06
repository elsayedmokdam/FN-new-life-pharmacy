"use client";

import Link from "next/link";
import {
  FiActivity,
  FiArrowUpCircle,
  FiCheckCircle,
  FiCreditCard,
  FiDollarSign,
  FiLifeBuoy,
  FiMapPin,
  FiServer,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";
import StatCard from "@/components/shared/stat-card/StatCard";
import Money from "@/components/shared/money/Money";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate } from "@/lib/format";
import type {
  AdminDashboardPayload,
  AdminPlatformAnalyticsPayload,
} from "@/services/types/dashboard_interface";

function AdoptionRow({
  label,
  count,
  total,
  pct,
}: {
  label: string;
  count: number;
  total: number;
  pct: number;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="num font-semibold text-muted-foreground">
          {count}/{total} ({pct}%)
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-main-color"
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

export default function AdminDashboardView({
  data,
  analytics = null,
}: {
  data: AdminDashboardPayload;
  analytics?: AdminPlatformAnalyticsPayload | null;
}) {
  const { t, locale } = useT();

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={t("dashboard.totalOwners")}
          icon={<FiUsers className="size-5" />}
          value={<span className="num">{data.owners.total}</span>}
          hint={`${t("dashboard.activeOwners")}: ${data.owners.active}`}
        />
        <StatCard
          title={t("nav.branches")}
          icon={<FiMapPin className="size-5" />}
          value={<span className="num">{data.totalBranches}</span>}
        />
        <StatCard
          title={t("dashboard.activeSubscriptions")}
          icon={<FiCreditCard className="size-5" />}
          value={<span className="num">{data.subscriptions.active}</span>}
          hint={`${t("dashboard.expiredSubscriptions")}: ${data.subscriptions.expired}`}
        />
        <StatCard
          title={t("dashboard.cashCollected")}
          icon={<FiDollarSign className="size-5" />}
          value={
            <Money
              minor={data.cashSubscriptionsCollectedMinor}
              tone="deposit"
            />
          }
          hint={t("dashboard.collectionsCount", {
            count: data.cashCollectionsCount,
          })}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">{t("nav.subscriptions")}</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <FiServer className="size-3.5" />
              {t("dashboard.systemHealth")}: {data.health.database}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(
              ["active", "grace_period", "expired", "suspended"] as const
            ).map((status) => (
              <div
                key={status}
                className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3.5"
              >
                <StatusBadge value={status} />
                <span className="num text-xl font-bold">
                  {data.subscriptions[status]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
            <FiCheckCircle className="size-4 text-amber-500" />
            {t("dashboard.expiringIn14")}
          </h2>
          {!data.expiringSoon.length ? (
            <IsEmpty message={t("app.noData")} />
          ) : (
            <div className="space-y-2.5">
              {data.expiringSoon.map((item) => (
                <div
                  key={item.subscriptionId}
                  className="flex items-center justify-between rounded-xl border border-border p-3 text-sm"
                >
                  <div>
                    <div className="font-semibold">
                      {item.planName || "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("subscription.expiresAt")}:{" "}
                      {formatDate(item.expiresAt, locale)}
                    </div>
                  </div>
                  <StatusBadge value={item.effectiveStatus} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Phase F — Super Admin Platform Analytics (Platform-level only; zero private pharmacy financials) */}
      {analytics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title={t("adminAnalytics.upgradeRequests")}
              icon={<FiArrowUpCircle className="size-5" />}
              value={
                <span className="num">
                  {analytics.upgradeFunnel.totalRequests}
                </span>
              }
              hint={`${t("adminAnalytics.conversionRate")}: ${analytics.upgradeFunnel.conversionRatePct}%`}
            />
            <StatCard
              title={t("adminAnalytics.openTickets")}
              icon={<FiLifeBuoy className="size-5" />}
              value={
                <span className="num">
                  {analytics.supportAnalytics.openCount}
                </span>
              }
              hint={`${t("adminAnalytics.resolvedTickets")}: ${analytics.supportAnalytics.resolvedCount}`}
            />
            <StatCard
              title={t("adminAnalytics.avgResolution")}
              icon={<FiActivity className="size-5" />}
              value={
                <span className="num">
                  {analytics.supportAnalytics.avgResolutionHours !== null
                    ? `${analytics.supportAnalytics.avgResolutionHours}h`
                    : "—"}
                </span>
              }
              hint={
                analytics.supportAnalytics.avgFirstResponseHours !== null
                  ? `${t("adminAnalytics.firstResponse")}: ${analytics.supportAnalytics.avgFirstResponseHours}h`
                  : undefined
              }
            />
            <StatCard
              title={t("adminAnalytics.onboardingCompletion")}
              icon={<FiTrendingUp className="size-5" />}
              value={
                <span className="num">
                  {analytics.productAdoption.onboardingCompletionPct}%
                </span>
              }
              hint={`${analytics.productAdoption.onboardingCompletedTenants}/${analytics.productAdoption.totalTenants}`}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Subscribers by Plan */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {t("adminAnalytics.planDistribution")}
                </h3>
                <Link
                  href="/admin/subscriptions?tab=requests"
                  className="text-xs font-semibold text-main-color hover:underline"
                >
                  {t("upgradeRequest.adminTab")}
                </Link>
              </div>
              {!analytics.planDistribution.length ? (
                <IsEmpty message={t("app.noData")} />
              ) : (
                <div className="space-y-2.5">
                  {analytics.planDistribution.map((p) => (
                    <div
                      key={p.code}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/20 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-foreground">
                          {p.name}
                        </span>
                        <span className="ms-1.5 font-mono text-muted-foreground">
                          ({p.code})
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {t("status.active")}: <strong>{p.active}</strong>
                        </span>
                        <span className="text-muted-foreground">
                          {t("app.total")}: <strong>{p.total}</strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Product Adoption (Aggregated Tenant Counts Only) */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3">
              <h3 className="text-base font-bold">
                {t("adminAnalytics.productAdoption")}
              </h3>
              <div className="space-y-3">
                <AdoptionRow
                  label={t("adminAnalytics.adoptPos")}
                  count={analytics.productAdoption.posActiveTenants}
                  total={analytics.productAdoption.totalTenants}
                  pct={analytics.productAdoption.posAdoptionPct}
                />
                <AdoptionRow
                  label={t("adminAnalytics.adoptInventory")}
                  count={analytics.productAdoption.inventoryActiveTenants}
                  total={analytics.productAdoption.totalTenants}
                  pct={analytics.productAdoption.inventoryAdoptionPct}
                />
                <AdoptionRow
                  label={t("adminAnalytics.adoptPurchases")}
                  count={analytics.productAdoption.purchasesActiveTenants}
                  total={analytics.productAdoption.totalTenants}
                  pct={analytics.productAdoption.purchasesAdoptionPct}
                />
                <AdoptionRow
                  label={t("adminAnalytics.adoptOcr")}
                  count={analytics.productAdoption.ocrActiveTenants}
                  total={analytics.productAdoption.totalTenants}
                  pct={analytics.productAdoption.ocrAdoptionPct}
                />
                <AdoptionRow
                  label={t("adminAnalytics.adoptAiRx")}
                  count={analytics.productAdoption.aiPrescriptionTenants}
                  total={analytics.productAdoption.totalTenants}
                  pct={analytics.productAdoption.aiPrescriptionAdoptionPct}
                />
              </div>
            </div>
          </div>

          {/* Monthly Platform Subscriptions & Cash Collections Trend */}
          {analytics.monthlyTrends.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3">
              <h3 className="text-base font-bold">
                {t("adminAnalytics.monthlyPlatformTrends")}
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {analytics.monthlyTrends.map((m) => (
                  <div
                    key={m.month}
                    className="rounded-xl border border-border bg-muted/20 p-3 text-xs space-y-1"
                  >
                    <div className="font-mono font-bold text-foreground">
                      {m.month}
                    </div>
                    <div className="text-muted-foreground">
                      {t("adminAnalytics.subsCreated")}:{" "}
                      <strong className="text-foreground">
                        {m.subscriptionsCreated}
                      </strong>
                    </div>
                    <Money minor={m.cashCollectedMinor} tone="deposit" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
