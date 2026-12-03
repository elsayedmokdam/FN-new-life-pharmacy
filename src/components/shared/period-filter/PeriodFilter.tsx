"use client";

import { useT } from "@/i18n/LocaleProvider";
import type { Period } from "@/services/types/enums";
import { cn } from "@/lib/utils";

const PERIODS: Period[] = [
  "today",
  "yesterday",
  "this_week",
  "this_month",
  "last_month",
  "custom",
  "all",
];

export interface PeriodValue {
  period: Period;
  from?: string;
  to?: string;
}

export default function PeriodFilter({
  value,
  onChange,
  className,
}: {
  value: PeriodValue;
  onChange: (next: PeriodValue) => void;
  className?: string;
}) {
  const { t } = useT();
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <select
        value={value.period}
        onChange={(e) => {
          const period = e.target.value as Period;
          onChange(
            period === "custom"
              ? { period, from: value.from ?? "", to: value.to ?? "" }
              : { period },
          );
        }}
        className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-semibold text-foreground outline-none focus:border-ring sm:text-sm"
      >
        {PERIODS.map((p) => (
          <option key={p} value={p}>
            {t(`period.${p}`)}
          </option>
        ))}
      </select>

      {value.period === "custom" && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label={t("period.from")}
            value={value.from ?? ""}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            className="h-9 rounded-xl border border-input bg-card px-2.5 text-xs text-foreground outline-none focus:border-ring"
          />
          <span className="text-xs text-muted-foreground">—</span>
          <input
            type="date"
            aria-label={t("period.to")}
            value={value.to ?? ""}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            className="h-9 rounded-xl border border-input bg-card px-2.5 text-xs text-foreground outline-none focus:border-ring"
          />
        </div>
      )}
    </div>
  );
}
