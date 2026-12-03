"use client";

import { formatMinor } from "@/lib/money";
import { useAppSelector } from "@/redux/store/hooks";
import { cn } from "@/lib/utils";

export type MoneyTone =
  | "default"
  | "withdrawal"
  | "deposit"
  | "debt"
  | "credit"
  | "commission"
  | "auto";

const TONE: Record<Exclude<MoneyTone, "auto">, string> = {
  default: "text-foreground",
  withdrawal: "text-withdrawal",
  deposit: "text-deposit",
  debt: "text-debt",
  credit: "text-credit",
  commission: "text-commission",
};

export default function Money({
  minor,
  tone = "default",
  currency: currencyProp,
  signed = false,
  className,
}: {
  minor: number | null | undefined;
  tone?: MoneyTone;
  currency?: string;
  signed?: boolean;
  className?: string;
}) {
  const privacy = useAppSelector((s) => s.ui.privacy);
  const storeCurrency = useAppSelector((s) => s.ui.currency);
  const currency = currencyProp ?? storeCurrency ?? "EGP";
  const v = minor ?? 0;

  const resolvedTone: Exclude<MoneyTone, "auto"> =
    tone === "auto"
      ? v < 0
        ? "withdrawal"
        : v > 0
          ? "deposit"
          : "default"
      : tone;

  const formatted = formatMinor(v);
  const prefix = signed && v > 0 ? "+" : "";

  return (
    <span className={cn("num font-semibold", TONE[resolvedTone], className)}>
      {privacy ? "••••••" : `${prefix}${formatted} ${currency}`}
    </span>
  );
}
