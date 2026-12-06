import { describe, expect, it } from "vitest";
import {
  classifyDiscountRank,
  computePurchaseDiscountRankClient,
} from "../medicineRank";

describe("medicineRank client helper", () => {
  it("classifies exact boundaries (>40% diamond, 30-40% gold, 20-<30% silver, <20% bronze)", () => {
    expect(classifyDiscountRank(4500)).toBe("diamond");
    expect(classifyDiscountRank(4001)).toBe("diamond");
    expect(classifyDiscountRank(4000)).toBe("gold");
    expect(classifyDiscountRank(3500)).toBe("gold");
    expect(classifyDiscountRank(3000)).toBe("gold");
    expect(classifyDiscountRank(2500)).toBe("silver");
    expect(classifyDiscountRank(2000)).toBe("silver");
    expect(classifyDiscountRank(1999)).toBe("bronze");
    expect(classifyDiscountRank(1500)).toBe("bronze");
    expect(classifyDiscountRank(null)).toBeNull();
  });

  it("accounts for bonus quantities via lineNetTotalMinor / (paid + bonus) and handles zero selling price", () => {
    const res = computePurchaseDiscountRankClient({
      sellingPriceMinor: 10000,
      lineNetTotalMinor: 75000,
      quantity: 10,
      bonusQuantity: 5,
    });
    expect(res.effectivePackCostMinor).toBe(5000);
    expect(res.discountPct).toBe(50);
    expect(res.rank).toBe("diamond");

    const invalid = computePurchaseDiscountRankClient({
      sellingPriceMinor: 0,
      lineNetTotalMinor: 5000,
      quantity: 1,
    });
    expect(invalid.rank).toBeNull();
    expect(invalid.discountPctBps).toBeNull();
  });
});
