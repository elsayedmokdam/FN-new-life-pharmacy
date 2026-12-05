import { describe, expect, it } from "vitest";
import {
  formatScannerDiscountAmount,
  formatScannerDiscountPct,
  initScannerPricingState,
  updateScannerDiscountInput,
  updateScannerDiscountMode,
  updateScannerPurchasePrice,
  updateScannerSellingPrice,
  validateScannerPricing,
} from "../scannerPricing";

describe("scannerPricing — Dual Mode (% and EGP) Barcode Scanner Pricing Utility", () => {
  it("1. Percentage (%) mode: calculates Discount Amount (EGP) & Purchase Price automatically", () => {
    let s = initScannerPricingState({
      sellingPriceMajor: "90.00",
      discountMode: "percent",
    });
    s = updateScannerDiscountInput(s, "25");

    expect(s.activeInput).toBe("discount");
    expect(s.discountMode).toBe("percent");
    expect(s.purchasePriceMajor).toBe("67.50");
    expect(formatScannerDiscountAmount(s)).toBe("22.50");
    expect(formatScannerDiscountPct(s)).toBe("25.00%");

    const v = validateScannerPricing(s);
    expect(v.valid).toBe(true);
    expect(v.resolved).toEqual({
      sellingPriceMinor: 9000,
      unitPurchasePriceMinor: 6750,
      pharmacistDiscountMinor: 2250,
      pharmacistDiscountType: "percent",
      discountPctBps: 2500,
    });
  });

  it("2. Fixed Amount (EGP) mode: calculates Purchase Price & Discount % automatically", () => {
    let s = initScannerPricingState({
      sellingPriceMajor: "100.00",
      discountMode: "amount",
    });
    s = updateScannerDiscountInput(s, "25.00");

    expect(s.activeInput).toBe("discount");
    expect(s.discountMode).toBe("amount");
    expect(s.purchasePriceMajor).toBe("75.00");
    expect(formatScannerDiscountAmount(s)).toBe("25.00");
    expect(formatScannerDiscountPct(s)).toBe("25.00%");

    const v = validateScannerPricing(s);
    expect(v.valid).toBe(true);
    expect(v.resolved).toEqual({
      sellingPriceMinor: 10000,
      unitPurchasePriceMinor: 7500,
      pharmacistDiscountMinor: 2500,
      pharmacistDiscountType: "amount",
      discountPctBps: 2500,
    });
  });

  it("3. Direct Purchase Price: calculates both Discount Amount (EGP) & Discount % automatically", () => {
    let s = initScannerPricingState({
      sellingPriceMajor: "90.00",
      discountMode: "percent",
    });
    s = updateScannerPurchasePrice(s, "60.00");

    expect(s.activeInput).toBe("purchase");
    expect(s.discountInput).toBe("33.33"); // displayed in selected % mode
    expect(formatScannerDiscountAmount(s)).toBe("30.00");
    expect(formatScannerDiscountPct(s)).toBe("33.33%");

    // Switching selector to EGP converts displayed discount to 30.00 without losing manual Purchase Price
    s = updateScannerDiscountMode(s, "amount");
    expect(s.activeInput).toBe("purchase");
    expect(s.discountInput).toBe("30.00");
    expect(formatScannerDiscountAmount(s)).toBe("30.00");
    expect(formatScannerDiscountPct(s)).toBe("33.33%");
  });

  it("4. Switching between % and EGP selector converts entered discount smoothly without circular updates", () => {
    let s = initScannerPricingState({
      sellingPriceMajor: "100.00",
      discountMode: "percent",
    });
    s = updateScannerDiscountInput(s, "20");
    expect(s.purchasePriceMajor).toBe("80.00");

    // Switch % -> EGP: discount converts 20% -> 20.00 EGP, Purchase stays 80.00
    s = updateScannerDiscountMode(s, "amount");
    expect(s.discountMode).toBe("amount");
    expect(s.discountInput).toBe("20.00");
    expect(s.purchasePriceMajor).toBe("80.00");

    // Change Selling Price 100 -> 200 while in EGP mode (activeInput=discount): keeps 20.00 EGP -> Purchase 180.00, 10.00%
    s = updateScannerSellingPrice(s, "200.00");
    expect(s.purchasePriceMajor).toBe("180.00");
    expect(formatScannerDiscountPct(s)).toBe("10.00%");

    // Switch EGP -> %: discount converts 10.00%, then change Selling 200 -> 150: keeps 10.00% -> Discount 15.00 EGP, Purchase 135.00!
    s = updateScannerDiscountMode(s, "percent");
    expect(s.discountInput).toBe("10.00");
    s = updateScannerSellingPrice(s, "150.00");
    expect(s.purchasePriceMajor).toBe("135.00");
    expect(formatScannerDiscountAmount(s)).toBe("15.00");
  });

  it("5. Selling Price only or missing/zero Selling Price -> rejected", () => {
    const sellingOnly = initScannerPricingState({ sellingPriceMajor: "85.00" });
    expect(validateScannerPricing(sellingOnly).errorCode).toBe(
      "purchase_or_discount_required",
    );

    const missingSelling = updateScannerDiscountInput(
      initScannerPricingState({ sellingPriceMajor: "", discountMode: "percent" }),
      "20",
    );
    expect(validateScannerPricing(missingSelling).errorCode).toBe(
      "selling_required",
    );

    const zeroSelling = updateScannerPurchasePrice(
      initScannerPricingState({ sellingPriceMajor: "0" }),
      "50.00",
    );
    expect(validateScannerPricing(zeroSelling).errorCode).toBe(
      "selling_invalid",
    );
  });

  it("6. Rejects negative discount, >100%, ===100%, EGP > Selling, EGP === Selling, and Purchase > Selling", () => {
    // Negative %
    let s = initScannerPricingState({
      sellingPriceMajor: "100.00",
      discountMode: "percent",
    });
    s = updateScannerDiscountInput(s, "-5");
    expect(s.purchasePriceMajor).toBe("");
    expect(validateScannerPricing(s).errorCode).toBe("discount_negative");

    // > 100%
    s = updateScannerDiscountInput(s, "110");
    expect(s.purchasePriceMajor).toBe("");
    expect(validateScannerPricing(s).errorCode).toBe("discount_pct_exceeds_100");

    // === 100%
    s = updateScannerDiscountInput(s, "100");
    expect(s.purchasePriceMajor).toBe("");
    expect(validateScannerPricing(s).errorCode).toBe("discount_equals_selling");

    // Fixed EGP negative / > selling / === selling
    let amt = initScannerPricingState({
      sellingPriceMajor: "100.00",
      discountMode: "amount",
    });
    expect(
      validateScannerPricing(updateScannerDiscountInput(amt, "-10")).errorCode,
    ).toBe("discount_negative");
    expect(
      validateScannerPricing(updateScannerDiscountInput(amt, "120")).errorCode,
    ).toBe("discount_exceeds_selling");
    expect(
      validateScannerPricing(updateScannerDiscountInput(amt, "100")).errorCode,
    ).toBe("discount_equals_selling");

    // Purchase > Selling & Purchase === 0
    amt = updateScannerPurchasePrice(amt, "105.00");
    expect(amt.discountInput).toBe("");
    expect(validateScannerPricing(amt).errorCode).toBe(
      "purchase_exceeds_selling",
    );
    expect(
      validateScannerPricing(updateScannerPurchasePrice(amt, "0")).errorCode,
    ).toBe("purchase_must_be_positive");
  });

  it("7. Clearing one input clears the dependent field with zero stale values", () => {
    let s = initScannerPricingState({
      sellingPriceMajor: "100.00",
      discountMode: "percent",
    });
    s = updateScannerDiscountInput(s, "25");
    expect(s.purchasePriceMajor).toBe("75.00");

    s = updateScannerDiscountInput(s, "");
    expect(s.discountInput).toBe("");
    expect(s.purchasePriceMajor).toBe("");
    expect(s.activeInput).toBeNull();

    s = updateScannerPurchasePrice(s, "80.00");
    expect(s.discountInput).toBe("20.00");
    s = updateScannerPurchasePrice(s, "");
    expect(s.purchasePriceMajor).toBe("");
    expect(s.discountInput).toBe("");
    expect(s.activeInput).toBeNull();
  });

  it("8. Decimal precision & rounding (zero floating-point drift in both % and EGP modes)", () => {
    // 19.99 - 0.10 = 19.89 in fixed EGP mode
    let s = initScannerPricingState({
      sellingPriceMajor: "19.99",
      discountMode: "amount",
    });
    s = updateScannerDiscountInput(s, "0.10");
    expect(s.purchasePriceMajor).toBe("19.89");
    expect(validateScannerPricing(s).resolved?.unitPurchasePriceMinor).toBe(
      1989,
    );

    // 12.50% of 19.99 EGP -> 2.50 EGP discount, 17.49 EGP purchase
    let p = initScannerPricingState({
      sellingPriceMajor: "19.99",
      discountMode: "percent",
    });
    p = updateScannerDiscountInput(p, "12.5");
    expect(p.purchasePriceMajor).toBe("17.49");
    expect(formatScannerDiscountAmount(p)).toBe("2.50");
    expect(formatScannerDiscountPct(p)).toBe("12.50%");

    // 0% discount -> Purchase === Selling is valid
    p = updateScannerDiscountInput(p, "0");
    expect(p.purchasePriceMajor).toBe("19.99");
    expect(validateScannerPricing(p).valid).toBe(true);
  });
});
