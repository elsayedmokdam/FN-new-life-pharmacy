import type { MedicineDiscountRank } from "@/services/types/enums";

/**
 * Mirrors backend `medicineRank.calc.js` exact boundaries (basis points: 100 bps = 1.00%):
 * - > 40%              -> diamond (ألماسي)
 * - >= 30% and <= 40%  -> gold (ذهبي)
 * - >= 20% and < 30%   -> silver (فضي)
 * - < 20%              -> bronze (برونزي)
 */
export function classifyDiscountRank(
  discountPctBps: number | null | undefined,
): MedicineDiscountRank | null {
  if (
    discountPctBps === null ||
    discountPctBps === undefined ||
    !Number.isFinite(discountPctBps)
  ) {
    return null;
  }
  const bps = Math.round(discountPctBps);
  if (bps > 4000) return "diamond";
  if (bps >= 3000) return "gold";
  if (bps >= 2000) return "silver";
  return "bronze";
}

export function computePurchaseDiscountRankClient({
  sellingPriceMinor,
  lineNetTotalMinor,
  quantity,
  bonusQuantity = 0,
  unitPurchasePriceMinor,
}: {
  sellingPriceMinor?: number | null;
  lineNetTotalMinor?: number | null;
  quantity?: number | null;
  bonusQuantity?: number | null;
  unitPurchasePriceMinor?: number | null;
}): {
  effectivePackCostMinor: number | null;
  discountPctBps: number | null;
  discountPct: number | null;
  rank: MedicineDiscountRank | null;
} {
  const paidQty = Math.max(0, Math.trunc(Number(quantity) || 0));
  const bonusQty = Math.max(0, Math.trunc(Number(bonusQuantity) || 0));
  const totalPacks = paidQty + bonusQty;

  let effectivePackCostMinor: number | null = null;
  if (
    totalPacks > 0 &&
    lineNetTotalMinor !== null &&
    lineNetTotalMinor !== undefined &&
    Number.isFinite(lineNetTotalMinor) &&
    lineNetTotalMinor >= 0
  ) {
    effectivePackCostMinor = Math.round(lineNetTotalMinor / totalPacks);
  } else if (
    unitPurchasePriceMinor !== null &&
    unitPurchasePriceMinor !== undefined &&
    Number.isFinite(unitPurchasePriceMinor) &&
    unitPurchasePriceMinor >= 0
  ) {
    effectivePackCostMinor = Math.round(unitPurchasePriceMinor);
  }

  const sellMinor =
    sellingPriceMinor !== null &&
    sellingPriceMinor !== undefined &&
    Number.isFinite(sellingPriceMinor)
      ? Math.round(sellingPriceMinor)
      : 0;

  if (sellMinor <= 0 || effectivePackCostMinor === null) {
    return {
      effectivePackCostMinor,
      discountPctBps: null,
      discountPct: null,
      rank: null,
    };
  }

  const discountPctBps = Math.round(
    ((sellMinor - effectivePackCostMinor) * 10000) / sellMinor,
  );

  return {
    effectivePackCostMinor,
    discountPctBps,
    discountPct: Number((discountPctBps / 100).toFixed(2)),
    rank: classifyDiscountRank(discountPctBps),
  };
}
