"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  FiAlertTriangle,
  FiAward,
  FiBarChart2,
  FiSearch,
  FiTrendingDown,
  FiTrendingUp,
} from "react-icons/fi";
import Money from "@/components/shared/money/Money";
import MedicineRankBadge from "@/components/shared/medicine-rank-badge/MedicineRankBadge";
import FeatureUpgradeNotice from "@/components/shared/feature-gate/FeatureUpgradeNotice";
import { useT } from "@/i18n/LocaleProvider";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { useSubscriptionFeature } from "@/hooks/useSubscriptionFeature";
import { getMedicineProfitabilityAction } from "@/services/actions/dashboard.action";
import type { PeriodValue } from "@/components/shared/period-filter/PeriodFilter";
import type { MedicineProfitabilityPayload } from "@/services/types/dashboard_interface";
import type { MedicineDiscountRank } from "@/services/types/enums";

const RANK_BAR_COLORS: Record<MedicineDiscountRank, string> = {
  diamond: "bg-sky-500",
  gold: "bg-amber-500",
  silver: "bg-slate-400",
  bronze: "bg-orange-600",
};

export default function ProfitableMedicinesSection({
  periodVal,
  branchId,
}: {
  periodVal: PeriodValue;
  branchId?: string | null;
}) {
  const { t } = useT();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "#223042" : "#dfe6e9";
  const textColor = isDark ? "#94a3b8" : "#5b6878";

  // Layer 1 Tenant Entitlement check (read-only analytics feature)
  const access = useSubscriptionFeature("medicineProfitabilityAnalytics", {
    requireWrite: false,
  });

  const [rankFilter, setRankFilter] = useState<"" | MedicineDiscountRank>("");
  const [sortBy, setSortBy] = useState<
    "grossProfit" | "profitMargin" | "unitsSold" | "netRevenue"
  >("grossProfit");
  const [topLimit, setTopLimit] = useState<5 | 10>(10);
  const [minMarginUnits, setMinMarginUnits] = useState<number>(5);
  const [search, setSearch] = useState("");

  const isCustomIncomplete =
    periodVal.period === "custom" && (!periodVal.from || !periodVal.to);

  const query = useCachedQuery<MedicineProfitabilityPayload>({
    domain: "dashboard:medicine-profitability",
    params: {
      period: periodVal.period,
      from: periodVal.from || undefined,
      to: periodVal.to || undefined,
      branchId: branchId || undefined,
      rank: rankFilter || undefined,
      search: search.trim() || undefined,
      sortBy,
      minMarginUnits,
      topLimit,
    },
    tags: ["dashboard", "sales", "inventory"],
    staleTimeMs: 60_000,
    gcTimeMs: 300_000,
    enabled: access.allowed && !isCustomIncomplete,
    fetcher: async () => {
      const res = await getMedicineProfitabilityAction({
        period: periodVal.period,
        from: periodVal.from || undefined,
        to: periodVal.to || undefined,
        branchId: branchId || undefined,
        rank: rankFilter || undefined,
        search: search.trim() || undefined,
        sortBy,
        minMarginUnits,
        topLimit,
      });
      return res.ok ? { ok: true, data: res.data.data } : res;
    },
  });

  if (!access.allowed) {
    return (
      <FeatureUpgradeNotice
        title={t("profitability.title")}
        reason={access.reason}
        isOwner
      />
    );
  }

  const data = query.data;
  const trendData = (data?.profitTrend ?? []).map((pt) => ({
    date: pt.date,
    revenue: pt.netRevenueMinor / 100,
    grossProfit: pt.grossProfitMinor / 100,
  }));

  const insightCards = data
    ? [
        {
          key: "highProfitHighVolume",
          title: t("profitability.insightHighProfitHighVol"),
          tone: "border-emerald-500/30 bg-emerald-500/5",
          icon: <FiTrendingUp className="size-4 text-emerald-600" />,
          rows: data.insights.highProfitHighVolume.map((r) => ({
            id: r.medicineId,
            name: r.brandName,
            meta: `${r.netUnitsSold} · ${r.profitMarginPct}%`,
            profitMinor: r.grossProfitMinor,
            rank: r.medicineRank,
          })),
        },
        {
          key: "highMarginLowVolume",
          title: t("profitability.insightHighMarginLowVol"),
          tone: "border-sky-500/30 bg-sky-500/5",
          icon: <FiAward className="size-4 text-sky-600" />,
          rows: data.insights.highMarginLowVolume.map((r) => ({
            id: r.medicineId,
            name: r.brandName,
            meta: `${r.profitMarginPct}% (${r.netUnitsSold})`,
            profitMinor: r.grossProfitMinor,
            rank: r.medicineRank,
          })),
        },
        {
          key: "highVolumeLowMargin",
          title: t("profitability.insightHighVolLowMargin"),
          tone: "border-amber-500/30 bg-amber-500/5",
          icon: <FiBarChart2 className="size-4 text-amber-600" />,
          rows: data.insights.highVolumeLowMargin.map((r) => ({
            id: r.medicineId,
            name: r.brandName,
            meta: `${r.netUnitsSold} · ${r.profitMarginPct}%`,
            profitMinor: r.grossProfitMinor,
            rank: r.medicineRank,
          })),
        },
        {
          key: "diamondSlowMovers",
          title: t("profitability.insightDiamondSlow"),
          tone: "border-indigo-500/30 bg-indigo-500/5",
          icon: <FiAlertTriangle className="size-4 text-indigo-600" />,
          rows: data.insights.diamondSlowMovers.map((r) => ({
            id: r.medicineId,
            name: r.brandName,
            meta: `${t("inventory.availableQty")}: ${r.currentAvailableStock} · ${t("profitability.unitsSold")}: ${r.netUnitsSold}`,
            profitMinor: null,
            rank: r.medicineRank,
          })),
        },
        {
          key: "profitableLowStock",
          title: t("profitability.insightProfitableLowStock"),
          tone: "border-destructive/30 bg-destructive/5",
          icon: <FiAlertTriangle className="size-4 text-destructive" />,
          rows: data.insights.profitableLowStock.map((r) => ({
            id: r.medicineId,
            name: r.brandName,
            meta: `${t("inventory.availableQty")}: ${r.currentAvailableStock}`,
            profitMinor: r.grossProfitMinor,
            rank: r.medicineRank,
          })),
        },
        {
          key: "decliningProfitability",
          title: t("profitability.insightDeclining"),
          tone: "border-orange-500/30 bg-orange-500/5",
          icon: <FiTrendingDown className="size-4 text-orange-600" />,
          rows: data.insights.decliningProfitability.map((r) => ({
            id: r.medicineId,
            name: r.brandName,
            meta: `${r.profitChangePct}%`,
            profitMinor: r.grossProfitMinor,
            rank: r.medicineRank,
          })),
        },
      ].filter((c) => c.rows.length > 0)
    : [];

  return (
    <section
      data-testid="profitable-medicines-section"
      className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
            <FiAward className="size-4 text-main-color" />
            {t("profitability.title")}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("profitability.grossProfitDisclaimer")}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FiSearch className="pointer-events-none absolute top-1/2 start-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("medicine.searchPlaceholder")}
              className="h-8 w-44 rounded-xl border border-input bg-background ps-8 pe-2.5 text-xs outline-none focus:border-ring"
            />
          </div>

          <select
            aria-label={t("rank.label")}
            value={rankFilter}
            onChange={(e) =>
              setRankFilter(e.target.value as "" | MedicineDiscountRank)
            }
            className="h-8 rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
          >
            <option value="">{t("rank.allRanks")}</option>
            <option value="diamond">{t("rank.diamond")}</option>
            <option value="gold">{t("rank.gold")}</option>
            <option value="silver">{t("rank.silver")}</option>
            <option value="bronze">{t("rank.bronze")}</option>
          </select>

          <select
            aria-label={t("profitability.sortBy")}
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as
                  | "grossProfit"
                  | "profitMargin"
                  | "unitsSold"
                  | "netRevenue",
              )
            }
            className="h-8 rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
          >
            <option value="grossProfit">{t("profitability.sortGrossProfit")}</option>
            <option value="profitMargin">{t("profitability.sortMargin")}</option>
            <option value="unitsSold">{t("profitability.sortUnitsSold")}</option>
            <option value="netRevenue">{t("profitability.sortNetRevenue")}</option>
          </select>

          <select
            aria-label={t("profitability.topLimit")}
            value={topLimit}
            onChange={(e) => setTopLimit(Number(e.target.value) === 5 ? 5 : 10)}
            className="h-8 rounded-xl border border-input bg-background px-2.5 text-xs outline-none focus:border-ring"
          >
            <option value={5}>Top 5</option>
            <option value={10}>Top 10</option>
          </select>
        </div>
      </div>

      {query.isLoading && !data ? (
        <div className="py-10 text-center text-xs text-muted-foreground">
          {t("app.loading")}
        </div>
      ) : !data ? (
        <div className="py-8 text-center text-xs text-muted-foreground">
          {t("app.noData")}
        </div>
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-muted/20 p-3">
              <div className="text-[11px] text-muted-foreground">
                {t("profitability.netRevenue")}
              </div>
              <div className="mt-1 text-base font-extrabold">
                <Money minor={data.summary.totalNetRevenueMinor} />
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/20 p-3">
              <div className="text-[11px] text-muted-foreground">
                {t("profitability.cogs")}
              </div>
              <div className="mt-1 text-base font-extrabold">
                <Money minor={data.summary.totalNetCogsMinor} />
              </div>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {t("dashboard.grossProfit")}
              </div>
              <div className="mt-1 text-base font-extrabold">
                <Money minor={data.summary.totalGrossProfitMinor} tone="deposit" />
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/20 p-3">
              <div className="text-[11px] text-muted-foreground">
                {t("profitability.grossMarginPct")}
              </div>
              <div className="num mt-1 text-base font-extrabold text-main-color">
                {data.summary.overallGrossMarginPct.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Top Profitable Medicines Table */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold">{t("profitability.topProfitable")}</h3>
            {data.topProfitable.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                {t("app.noData")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 text-start">{t("pos.medicine")}</th>
                      <th className="py-2 text-start">{t("rank.label")}</th>
                      <th className="py-2 text-end">{t("dashboard.grossProfit")}</th>
                      <th className="py-2 text-end">{t("profitability.grossMarginPct")}</th>
                      <th className="py-2 text-end">{t("profitability.unitsSold")}</th>
                      <th className="py-2 text-end">{t("profitability.netRevenue")}</th>
                      <th className="py-2 text-end">{t("inventory.availableQty")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.topProfitable.map((row) => (
                      <tr key={row.medicineId}>
                        <td className="py-2.5">
                          <div className="font-semibold text-foreground">
                            {row.brandName}
                          </div>
                          {row.concentration && (
                            <div className="text-[11px] text-muted-foreground">
                              {row.concentration}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5">
                          {row.medicineRank ? (
                            <MedicineRankBadge
                              rank={row.medicineRank}
                              discountPctBps={row.purchaseDiscountPctBps}
                              showPercent
                              compact
                            />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-2.5 text-end font-bold">
                          <Money
                            minor={row.grossProfitMinor}
                            tone={row.grossProfitMinor >= 0 ? "deposit" : "withdrawal"}
                          />
                        </td>
                        <td className="num py-2.5 text-end font-semibold text-main-color">
                          {row.profitMarginPct.toFixed(1)}%
                        </td>
                        <td className="num py-2.5 text-end font-semibold">
                          {row.netUnitsSold}
                        </td>
                        <td className="py-2.5 text-end">
                          <Money minor={row.netRevenueMinor} />
                        </td>
                        <td className="num py-2.5 text-end">
                          {row.currentAvailableStock}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Best Profit Margin + Rank Distribution */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Best Profit Margin */}
            <div className="rounded-xl border border-border bg-muted/15 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">
                  {t("profitability.bestMargin")}
                </h3>
                <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span>{t("profitability.minUnits")}:</span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={minMarginUnits}
                    onChange={(e) =>
                      setMinMarginUnits(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="num h-7 w-16 rounded-lg border border-input bg-background px-2 text-xs text-foreground"
                  />
                </label>
              </div>
              {data.bestMargin.items.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  {t("app.noData")}
                </p>
              ) : (
                <div className="space-y-2">
                  {data.bestMargin.items.slice(0, 6).map((m) => (
                    <div
                      key={m.medicineId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="truncate font-semibold">
                          {m.brandName}
                        </span>
                        {m.medicineRank && (
                          <MedicineRankBadge rank={m.medicineRank} compact />
                        )}
                      </div>
                      <div className="shrink-0 flex items-center gap-3">
                        <span className="num text-muted-foreground">
                          {m.netUnitsSold} {t("profitability.unitsShort")}
                        </span>
                        <span className="num font-extrabold text-emerald-600 dark:text-emerald-400">
                          {m.profitMarginPct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Rank Distribution */}
            <div className="rounded-xl border border-border bg-muted/15 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {t("profitability.rankDistribution")}
                </h3>
                <span className="num text-xs text-muted-foreground">
                  {data.rankDistribution.totalRankedSkus}{" "}
                  {t("profitability.rankedSkus")}
                </span>
              </div>
              <div className="space-y-2.5">
                {data.rankDistribution.tiers.map((tier) => (
                  <div key={tier.rank} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <MedicineRankBadge rank={tier.rank} compact />
                      <span className="num font-semibold">
                        {tier.count} ({tier.percentage.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full transition-all ${RANK_BAR_COLORS[tier.rank]}`}
                        style={{ width: `${Math.min(100, tier.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Profit Trend Chart */}
          {trendData.length > 0 && (
            <div className="rounded-xl border border-border bg-muted/15 p-4">
              <h3 className="mb-3 text-sm font-bold">
                {t("profitability.trendTitle")}
              </h3>
              <div className="h-64" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="date" stroke={textColor} fontSize={11} />
                    <YAxis stroke={textColor} fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        borderColor: "var(--border)",
                        color: "var(--popover-foreground)",
                        borderRadius: "0.75rem",
                      }}
                      labelStyle={{ color: "var(--foreground)" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name={t("profitability.netRevenue")}
                      stroke="#0f766e"
                      fill="#0f766e"
                      fillOpacity={0.14}
                    />
                    <Area
                      type="monotone"
                      dataKey="grossProfit"
                      name={t("dashboard.grossProfit")}
                      stroke="#059669"
                      fill="#059669"
                      fillOpacity={0.22}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Data-Backed Business Insights */}
          {insightCards.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold">
                {t("profitability.insightsTitle")}
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {insightCards.map((card) => (
                  <div
                    key={card.key}
                    className={`rounded-xl border p-3.5 space-y-2 ${card.tone}`}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                      {card.icon}
                      <span>{card.title}</span>
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {card.rows.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium">{r.name}</span>
                          <span className="num shrink-0 text-[11px] text-muted-foreground">
                            {r.meta}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
