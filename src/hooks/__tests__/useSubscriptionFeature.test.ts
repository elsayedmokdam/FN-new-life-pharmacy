import { describe, expect, it } from "vitest";
import { evaluateClientSubscriptionFeature } from "../useSubscriptionFeature";
import type { SubscriptionSummary } from "@/services/types/auth_interface";

const baseSub: SubscriptionSummary = {
  status: "active",
  planName: "Pro",
  expiresAt: "2027-01-01T00:00:00Z",
  graceEndsAt: "2027-01-08T00:00:00Z",
  features: {
    ocr: true,
    whatsapp: true,
    multiBranchAnalytics: true,
    aiPrescriptionScanner: true,
    medicineProfitabilityAnalytics: true,
  },
};

describe("useSubscriptionFeature — Layer 1 Tenant Entitlements & Grace Period Parity", () => {
  it("blocks unsubscribed tenants from paid opt-in features", () => {
    expect(
      evaluateClientSubscriptionFeature({
        subscription: null,
        role: "owner",
        feature: "aiPrescriptionScanner",
        requireWrite: true,
      }).allowed,
    ).toBe(false);
    expect(
      evaluateClientSubscriptionFeature({
        subscription: null,
        role: "owner",
        feature: "medicineProfitabilityAnalytics",
        requireWrite: false,
      }).allowed,
    ).toBe(false);
  });

  it("allows active and grace_period for both read and write when enabled", () => {
    const active = evaluateClientSubscriptionFeature({
      subscription: baseSub,
      role: "staff",
      feature: "aiPrescriptionScanner",
      requireWrite: true,
    });
    expect(active.allowed).toBe(true);
    expect(active.inGracePeriod).toBe(false);

    const grace = evaluateClientSubscriptionFeature({
      subscription: { ...baseSub, status: "grace_period" },
      role: "owner",
      feature: "aiPrescriptionScanner",
      requireWrite: true,
    });
    expect(grace.allowed).toBe(true);
    expect(grace.inGracePeriod).toBe(true);
  });

  it("allows expired read-only features while blocking expired write features and all suspended features", () => {
    const expiredRead = evaluateClientSubscriptionFeature({
      subscription: { ...baseSub, status: "expired" },
      role: "owner",
      feature: "medicineProfitabilityAnalytics",
      requireWrite: false,
    });
    expect(expiredRead.allowed).toBe(true);

    const expiredWrite = evaluateClientSubscriptionFeature({
      subscription: { ...baseSub, status: "expired" },
      role: "owner",
      feature: "aiPrescriptionScanner",
      requireWrite: true,
    });
    expect(expiredWrite.allowed).toBe(false);
    expect(expiredWrite.reason).toBe("expired_read_only");

    const suspendedRead = evaluateClientSubscriptionFeature({
      subscription: { ...baseSub, status: "suspended" },
      role: "owner",
      feature: "medicineProfitabilityAnalytics",
      requireWrite: false,
    });
    expect(suspendedRead.allowed).toBe(false);
    expect(suspendedRead.reason).toBe("suspended");
  });

  it("blocks when feature flag is missing or false on plan snapshot", () => {
    const res = evaluateClientSubscriptionFeature({
      subscription: {
        ...baseSub,
        features: { ocr: true, whatsapp: true, multiBranchAnalytics: true },
      },
      role: "owner",
      feature: "aiPrescriptionScanner",
      requireWrite: false,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toBe("not_in_plan");
  });
});
