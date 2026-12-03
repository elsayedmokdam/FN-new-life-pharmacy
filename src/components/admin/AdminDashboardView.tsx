"use client";

import {
  FiCheckCircle,
  FiCreditCard,
  FiDollarSign,
  FiMapPin,
  FiServer,
  FiUsers,
} from "react-icons/fi";
import StatCard from "@/components/shared/stat-card/StatCard";
import Money from "@/components/shared/money/Money";
import StatusBadge from "@/components/shared/status-badge/StatusBadge";
import IsEmpty from "@/components/shared/is-empty/IsEmpty";
import { useT } from "@/i18n/LocaleProvider";
import { formatDate } from "@/lib/format";
import type { AdminDashboardPayload } from "@/services/types/dashboard_interface";

export default function AdminDashboardView({
  data,
}: {
  data: AdminDashboardPayload;
}) {
  const { t, locale } = useT();

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
    </div>
  );
}
