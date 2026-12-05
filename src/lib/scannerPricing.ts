import { formatRate, minorToInput, parseMinor, percentOf } from "@/lib/money";

export type ScannerPricingInputMode = "purchase" | "discount" | null;
export type ScannerDiscountMode = "percent" | "amount";

export interface ScannerPricingState {
  sellingPriceMajor: string;
  purchasePriceMajor: string;
  /** Discount value in the active `discountMode` ("%" or "EGP"). */
  discountInput: string;
  /** Selector between Percentage (%) and Fixed Amount (EGP). */
  discountMode: ScannerDiscountMode;
  /** Tracks which field the user last manually entered (prevents circular loops). */
  activeInput: ScannerPricingInputMode;
}

export type ScannerPricingErrorCode =
  | "selling_required"
  | "selling_invalid"
  | "purchase_or_discount_required"
  | "purchase_invalid"
  | "purchase_must_be_positive"
  | "purchase_exceeds_selling"
  | "discount_invalid"
  | "discount_negative"
  | "discount_exceeds_selling"
  | "discount_pct_exceeds_100"
  | "discount_equals_selling"
  | "inconsistent";

export interface ResolvedScannerPricing {
  sellingPriceMinor: number;
  unitPurchasePriceMinor: number;
  pharmacistDiscountMinor: number;
  pharmacistDiscountType: ScannerDiscountMode;
  discountPctBps: number;
}

export interface ScannerPricingValidation {
  valid: boolean;
  errorCode: ScannerPricingErrorCode | null;
  field: "selling" | "purchase" | "discount" | "either" | null;
  resolved: ResolvedScannerPricing | null;
}

/**
 * Parses a signed percentage string into integer basis points (100 = 1.00%),
 * allowing negative and >100% values so validation can return specific errors.
 */
function parseSignedBps(
  input: string | number | null | undefined,
): number | null {
  const s = String(input ?? "")
    .trim()
    .replace(/[,\s%]/g, "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const m = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const bps = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0") || 0);
  if (!Number.isSafeInteger(bps)) return null;
  return m[1] ? -bps : bps;
}

/**
 * Exact BigInt half-up calculation of discount percentage in basis points
 * (e.g., 2500 = 25.00%). Never uses floating-point arithmetic.
 */
export function computeDiscountPctBps(
  discountMinor: number,
  sellingMinor: number,
): number {
  if (
    !Number.isSafeInteger(discountMinor) ||
    !Number.isSafeInteger(sellingMinor) ||
    sellingMinor <= 0 ||
    discountMinor < 0
  ) {
    return 0;
  }
  return Number(
    (BigInt(discountMinor) * BigInt(10000) + BigInt(sellingMinor) / BigInt(2)) /
      BigInt(sellingMinor),
  );
}

/** Returns formatted read-only Discount Amount (EGP) and Discount Percentage (%). */
export function getScannerPricingReadOnlySummary(
  state: ScannerPricingState,
): { discountAmountLabel: string; discountPctLabel: string } {
  const result = validateScannerPricing(state);
  if (!result.valid || !result.resolved) {
    return { discountAmountLabel: "—", discountPctLabel: "—" };
  }
  return {
    discountAmountLabel: minorToInput(result.resolved.pharmacistDiscountMinor),
    discountPctLabel: `${formatRate(result.resolved.discountPctBps)}%`,
  };
}

/** Formats read-only discount percentage (e.g., "25.00%"), or "—" when not calculable. */
export function formatScannerDiscountPct(state: ScannerPricingState): string {
  return getScannerPricingReadOnlySummary(state).discountPctLabel;
}

/** Formats read-only discount amount (e.g., "25.00"), or "—" when not calculable. */
export function formatScannerDiscountAmount(
  state: ScannerPricingState,
): string {
  return getScannerPricingReadOnlySummary(state).discountAmountLabel;
}

function computePurchaseFromDiscount(
  sellingMinor: number | null,
  discountInput: string,
  discountMode: ScannerDiscountMode,
): string {
  if (sellingMinor === null || sellingMinor <= 0) return "";
  if (discountMode === "percent") {
    const bps = parseSignedBps(discountInput);
    if (bps === null || bps < 0 || bps >= 10000) return "";
    const discMinor = percentOf(sellingMinor, bps);
    const purMinor = sellingMinor - discMinor;
    return purMinor > 0 ? minorToInput(purMinor) : "";
  }
  const discMinor = parseMinor(discountInput);
  if (discMinor === null || discMinor < 0 || discMinor >= sellingMinor) {
    return "";
  }
  return minorToInput(sellingMinor - discMinor);
}

function computeDiscountFromPurchase(
  sellingMinor: number | null,
  purchaseInput: string,
  discountMode: ScannerDiscountMode,
): string {
  if (sellingMinor === null || sellingMinor <= 0) return "";
  const purMinor = parseMinor(purchaseInput);
  if (purMinor === null || purMinor <= 0 || purMinor > sellingMinor) {
    return "";
  }
  const discMinor = sellingMinor - purMinor;
  if (discountMode === "percent") {
    return formatRate(computeDiscountPctBps(discMinor, sellingMinor));
  }
  return minorToInput(discMinor);
}

/**
 * Initializes scanner pricing state from optional prefilled values
 * (e.g., existing medicine defaults, catalog reference selling price, or restored draft).
 */
export function initScannerPricingState({
  sellingPriceMajor = "",
  purchasePriceMajor = "",
  discountInput = "",
  discountMode = "percent",
  activeInput = null,
}: Partial<ScannerPricingState> = {}): ScannerPricingState {
  const sellTrim = sellingPriceMajor.trim();
  const purTrim = purchasePriceMajor.trim();
  const discTrim = discountInput.trim();
  const sellMinor = sellTrim ? parseMinor(sellTrim) : null;

  if (activeInput === "discount" || (!purTrim && discTrim)) {
    const computedPur = discTrim
      ? computePurchaseFromDiscount(sellMinor, discTrim, discountMode)
      : "";
    return {
      sellingPriceMajor: sellTrim,
      purchasePriceMajor: computedPur,
      discountInput: discTrim,
      discountMode,
      activeInput: discTrim ? "discount" : null,
    };
  }

  if (purTrim) {
    const computedDisc = computeDiscountFromPurchase(
      sellMinor,
      purTrim,
      discountMode,
    );
    return {
      sellingPriceMajor: sellTrim,
      purchasePriceMajor: purTrim,
      discountInput: computedDisc,
      discountMode,
      activeInput: "purchase",
    };
  }

  return {
    sellingPriceMajor: sellTrim,
    purchasePriceMajor: "",
    discountInput: "",
    discountMode,
    activeInput: null,
  };
}

/**
 * Switches between Percentage (%) and Fixed Amount (EGP) discount modes smoothly.
 * If the current state resolves to a valid price, converts the displayed discount
 * value into the newly chosen unit without losing the resolved pricing.
 */
export function updateScannerDiscountMode(
  state: ScannerPricingState,
  nextMode: ScannerDiscountMode,
): ScannerPricingState {
  if (state.discountMode === nextMode) return state;

  const check = validateScannerPricing(state);
  if (check.valid && check.resolved) {
    const convertedDiscount =
      nextMode === "percent"
        ? formatRate(check.resolved.discountPctBps)
        : minorToInput(check.resolved.pharmacistDiscountMinor);
    return {
      ...state,
      discountMode: nextMode,
      discountInput: convertedDiscount,
    };
  }

  if (state.activeInput === "discount") {
    return {
      ...state,
      discountMode: nextMode,
      discountInput: "",
      purchasePriceMajor: "",
      activeInput: null,
    };
  }

  const sellMinor = state.sellingPriceMajor.trim()
    ? parseMinor(state.sellingPriceMajor)
    : null;
  if (state.activeInput === "purchase") {
    return {
      ...state,
      discountMode: nextMode,
      discountInput: computeDiscountFromPurchase(
        sellMinor,
        state.purchasePriceMajor,
        nextMode,
      ),
    };
  }

  return {
    ...state,
    discountMode: nextMode,
    discountInput: "",
    purchasePriceMajor: "",
  };
}

/**
 * Updates Selling Price and recalculates the dependent field based on whichever
 * of Purchase Price or Discount (in its selected mode) the user last edited.
 */
export function updateScannerSellingPrice(
  state: ScannerPricingState,
  nextSellingMajor: string,
): ScannerPricingState {
  const sellMinor = nextSellingMajor.trim()
    ? parseMinor(nextSellingMajor)
    : null;

  if (state.activeInput === "discount") {
    return {
      ...state,
      sellingPriceMajor: nextSellingMajor,
      purchasePriceMajor: computePurchaseFromDiscount(
        sellMinor,
        state.discountInput,
        state.discountMode,
      ),
    };
  }

  if (state.activeInput === "purchase") {
    return {
      ...state,
      sellingPriceMajor: nextSellingMajor,
      discountInput: computeDiscountFromPurchase(
        sellMinor,
        state.purchasePriceMajor,
        state.discountMode,
      ),
    };
  }

  return {
    ...state,
    sellingPriceMajor: nextSellingMajor,
    purchasePriceMajor: "",
    discountInput: "",
  };
}

/**
 * User enters Purchase Price directly: makes Purchase Price the manual source
 * and immediately calculates Discount (both EGP and %, displayed in `discountMode`).
 * Clearing Purchase Price clears Discount too so no stale value remains.
 */
export function updateScannerPurchasePrice(
  state: ScannerPricingState,
  nextPurchaseMajor: string,
): ScannerPricingState {
  if (!nextPurchaseMajor.trim()) {
    return {
      ...state,
      purchasePriceMajor: "",
      discountInput: "",
      activeInput: null,
    };
  }

  const sellMinor = state.sellingPriceMajor.trim()
    ? parseMinor(state.sellingPriceMajor)
    : null;

  return {
    ...state,
    purchasePriceMajor: nextPurchaseMajor,
    discountInput: computeDiscountFromPurchase(
      sellMinor,
      nextPurchaseMajor,
      state.discountMode,
    ),
    activeInput: "purchase",
  };
}

/**
 * User enters Discount (in either Percentage % or Fixed Amount EGP mode):
 * makes Discount the manual source and immediately derives Purchase Price.
 * Clearing Discount clears Purchase Price too so no stale value remains.
 */
export function updateScannerDiscountInput(
  state: ScannerPricingState,
  nextDiscountInput: string,
): ScannerPricingState {
  if (!nextDiscountInput.trim()) {
    return {
      ...state,
      purchasePriceMajor: "",
      discountInput: "",
      activeInput: null,
    };
  }

  const sellMinor = state.sellingPriceMajor.trim()
    ? parseMinor(state.sellingPriceMajor)
    : null;

  return {
    ...state,
    discountInput: nextDiscountInput,
    purchasePriceMajor: computePurchaseFromDiscount(
      sellMinor,
      nextDiscountInput,
      state.discountMode,
    ),
    activeInput: "discount",
  };
}

/**
 * Validates the current scanner pricing state using exact integer minor units & basis points.
 */
export function validateScannerPricing(
  state: ScannerPricingState,
): ScannerPricingValidation {
  const sellTrim = state.sellingPriceMajor.trim();
  if (!sellTrim) {
    return {
      valid: false,
      errorCode: "selling_required",
      field: "selling",
      resolved: null,
    };
  }

  const sellingPriceMinor = parseMinor(sellTrim);
  if (sellingPriceMinor === null || sellingPriceMinor <= 0) {
    return {
      valid: false,
      errorCode: "selling_invalid",
      field: "selling",
      resolved: null,
    };
  }

  const purTrim = state.purchasePriceMajor.trim();
  const discTrim = state.discountInput.trim();

  if (!purTrim && !discTrim) {
    return {
      valid: false,
      errorCode: "purchase_or_discount_required",
      field: "either",
      resolved: null,
    };
  }

  if (state.activeInput === "discount" || (!purTrim && discTrim)) {
    if (state.discountMode === "percent") {
      const bps = parseSignedBps(discTrim);
      if (bps === null) {
        return {
          valid: false,
          errorCode: "discount_invalid",
          field: "discount",
          resolved: null,
        };
      }
      if (bps < 0) {
        return {
          valid: false,
          errorCode: "discount_negative",
          field: "discount",
          resolved: null,
        };
      }
      if (bps > 10000) {
        return {
          valid: false,
          errorCode: "discount_pct_exceeds_100",
          field: "discount",
          resolved: null,
        };
      }
      if (bps === 10000) {
        return {
          valid: false,
          errorCode: "discount_equals_selling",
          field: "discount",
          resolved: null,
        };
      }
      const pharmacistDiscountMinor = percentOf(sellingPriceMinor, bps);
      const unitPurchasePriceMinor = sellingPriceMinor - pharmacistDiscountMinor;
      if (unitPurchasePriceMinor <= 0) {
        return {
          valid: false,
          errorCode: "discount_equals_selling",
          field: "discount",
          resolved: null,
        };
      }
      return {
        valid: true,
        errorCode: null,
        field: null,
        resolved: {
          sellingPriceMinor,
          unitPurchasePriceMinor,
          pharmacistDiscountMinor,
          pharmacistDiscountType: "percent",
          discountPctBps: bps,
        },
      };
    }

    // Fixed Amount (EGP) mode
    const discountMinor = parseMinor(discTrim);
    if (discountMinor === null) {
      return {
        valid: false,
        errorCode: "discount_invalid",
        field: "discount",
        resolved: null,
      };
    }
    if (discountMinor < 0) {
      return {
        valid: false,
        errorCode: "discount_negative",
        field: "discount",
        resolved: null,
      };
    }
    if (discountMinor > sellingPriceMinor) {
      return {
        valid: false,
        errorCode: "discount_exceeds_selling",
        field: "discount",
        resolved: null,
      };
    }
    if (discountMinor === sellingPriceMinor) {
      return {
        valid: false,
        errorCode: "discount_equals_selling",
        field: "discount",
        resolved: null,
      };
    }
    const unitPurchasePriceMinor = sellingPriceMinor - discountMinor;
    return {
      valid: true,
      errorCode: null,
      field: null,
      resolved: {
        sellingPriceMinor,
        unitPurchasePriceMinor,
        pharmacistDiscountMinor: discountMinor,
        pharmacistDiscountType: "amount",
        discountPctBps: computeDiscountPctBps(discountMinor, sellingPriceMinor),
      },
    };
  }

  // Direct Purchase Price mode
  const purchaseMinor = parseMinor(purTrim);
  if (purchaseMinor === null) {
    return {
      valid: false,
      errorCode: "purchase_invalid",
      field: "purchase",
      resolved: null,
    };
  }
  if (purchaseMinor <= 0) {
    return {
      valid: false,
      errorCode: "purchase_must_be_positive",
      field: "purchase",
      resolved: null,
    };
  }
  if (purchaseMinor > sellingPriceMinor) {
    return {
      valid: false,
      errorCode: "purchase_exceeds_selling",
      field: "purchase",
      resolved: null,
    };
  }
  const pharmacistDiscountMinor = sellingPriceMinor - purchaseMinor;
  return {
    valid: true,
    errorCode: null,
    field: null,
    resolved: {
      sellingPriceMinor,
      unitPurchasePriceMinor: purchaseMinor,
      pharmacistDiscountMinor,
      pharmacistDiscountType: "amount",
      discountPctBps: computeDiscountPctBps(
        pharmacistDiscountMinor,
        sellingPriceMinor,
      ),
    },
  };
}

export function getScannerPricingErrorKey(
  code: ScannerPricingErrorCode | null,
): string | null {
  switch (code) {
    case "selling_required":
      return "purchase.scannerPricing.errSellingRequired";
    case "selling_invalid":
      return "purchase.scannerPricing.errSellingInvalid";
    case "purchase_or_discount_required":
      return "purchase.scannerPricing.errPurchaseOrDiscountRequired";
    case "purchase_invalid":
      return "purchase.scannerPricing.errPurchaseInvalid";
    case "purchase_must_be_positive":
      return "purchase.scannerPricing.errPurchasePositive";
    case "purchase_exceeds_selling":
      return "purchase.scannerPricing.errPurchaseExceedsSelling";
    case "discount_invalid":
      return "purchase.scannerPricing.errDiscountInvalid";
    case "discount_negative":
      return "purchase.scannerPricing.errDiscountNegative";
    case "discount_exceeds_selling":
      return "purchase.scannerPricing.errDiscountExceedsSelling";
    case "discount_pct_exceeds_100":
      return "purchase.scannerPricing.errDiscountPctExceeds100";
    case "discount_equals_selling":
      return "purchase.scannerPricing.errDiscountEqualsSelling";
    case "inconsistent":
      return "purchase.scannerPricing.errInconsistent";
    default:
      return null;
  }
}
