"use client";

import { useTheme } from "next-themes";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useT } from "@/i18n/LocaleProvider";
import type { OwnerDashboardPayload } from "@/services/types/dashboard_interface";

export default function DashboardCharts({
  charts,
}: {
  charts: OwnerDashboardPayload["charts"];
}) {
  const { t } = useT();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "#223042" : "#dfe6e9";
  const textColor = isDark ? "#94a3b8" : "#5b6878";

  const trendData = (charts.trends ?? []).map((x) => ({
    date: x.date,
    sales: x.cashSalesMinor / 100,
    profit: x.grossProfitMinor / 100,
    purchases: x.purchasesMinor / 100,
  }));

  const branchData = (charts.branchComparison ?? []).map((b) => ({
    name: b.branchName || "—",
    sales: b.cashSalesMinor / 100,
    profit: b.grossProfitMinor / 100,
  }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold">
          {t("dashboard.trendsTitle")}
        </h2>
        <div className="h-72" dir="ltr">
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
                dataKey="sales"
                name={t("dashboard.totalSales")}
                stroke="#0f766e"
                fill="#0f766e"
                fillOpacity={0.2}
              />
              <Area
                type="monotone"
                dataKey="profit"
                name={t("dashboard.grossProfit")}
                stroke="#059669"
                fill="#059669"
                fillOpacity={0.18}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold">
          {t("dashboard.branchComparison")}
        </h2>
        <div className="h-72" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={branchData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="name" stroke={textColor} fontSize={11} />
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
              <Bar
                dataKey="sales"
                name={t("dashboard.totalSales")}
                fill="#0f766e"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="profit"
                name={t("dashboard.grossProfit")}
                fill="#14b8a6"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
