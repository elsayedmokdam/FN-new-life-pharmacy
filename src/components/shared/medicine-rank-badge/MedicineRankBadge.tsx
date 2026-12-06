"use client";

import { useT } from "@/i18n/LocaleProvider";
import type { MedicineDiscountRank } from "@/services/types/enums";

const RANK_STYLES: Record<
  MedicineDiscountRank,
  { badge: string; icon: string }
> = {
  diamond: {
    badge:
      "border-sky-400/50 bg-gradient-to-r from-cyan-500/15 via-sky-500/15 to-indigo-500/15 text-sky-700 dark:border-sky-400/40 dark:text-sky-300",
    icon: "◆",
  },
  gold: {
    badge:
      "border-amber-500/50 bg-gradient-to-r from-amber-500/20 to-yellow-500/15 text-amber-800 dark:border-amber-400/40 dark:text-amber-300",
    icon: "★",
  },
  silver: {
    badge:
      "border-slate-400/50 bg-gradient-to-r from-slate-400/20 to-zinc-300/20 text-slate-700 dark:border-slate-400/40 dark:text-slate-200",
    icon: "●",
  },
  bronze: {
    badge:
      "border-orange-500/40 bg-gradient-to-r from-orange-600/15 to-amber-700/15 text-orange-800 dark:border-orange-400/40 dark:text-orange-300",
    icon: "▲",
  },
};

export default function MedicineRankBadge({
  rank,
  discountPctBps,
  showPercent = false,
  compact = false,
}: {
  rank?: MedicineDiscountRank | null;
  discountPctBps?: number | null;
  showPercent?: boolean;
  compact?: boolean;
}) {
  const { t } = useT();
  if (!rank) return null;

  const style = RANK_STYLES[rank];
  const pctStr =
    discountPctBps !== null &&
    discountPctBps !== undefined &&
    Number.isFinite(discountPctBps)
      ? `${(discountPctBps / 100).toFixed(1)}%`
      : null;

  return (
    <span
      data-testid={`medicine-rank-${rank}`}
      title={
        pctStr ? `${t(`rank.${rank}`)} (${pctStr})` : t(`rank.${rank}`)
      }
      className={`inline-flex items-center gap-1 rounded-full border font-bold tracking-tight ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
      } ${style.badge}`}
    >
      <span aria-hidden="true" className="text-[10px] leading-none">
        {style.icon}
      </span>
      <span>{t(`rank.${rank}`)}</span>
      {showPercent && pctStr && (
        <span className="num opacity-80">({pctStr})</span>
      )}
    </span>
  );
}
