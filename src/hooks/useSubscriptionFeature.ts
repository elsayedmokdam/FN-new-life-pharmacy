"use client";

import { useAppSelector } from "@/redux/store/hooks";
import type {
  SubscriptionFeatures,
  SubscriptionSummary,
} from "@/services/types/auth_interface";

export type PaidOptInFeatureKey =
  | "aiPrescriptionScanner"
  | "medicineProfitabilityAnalytics";

export type SubscriptionFeatureKey = keyof SubscriptionFeatures;

export const OPT_IN_PAID_FEATURES = new Set<SubscriptionFeatureKey>([
  "aiPrescriptionScanner",
  "medicineProfitabilityAnalytics",
]);

export const LEGACY_DEFAULT_ENABLED_FEATURES = new Set<SubscriptionFeatureKey>([
  "ocr",
  "whatsapp",
  "multiBranchAnalytics",
  "inventoryForecasting",
]);

export interface FeatureAccessDecision {
  allowed: boolean;
  reason:
    | "allowed"
    | "not_in_plan"
    | "no_subscription"
    | "suspended"
    | "expired_read_only";
  inGracePeriod: boolean;
}

/**
 * Pure Layer-1 (Tenant Subscription Entitlement) evaluator.
 * Mirrors backend `evaluateSubscriptionFeatureAccess` 1-to-1, including grace-period
 * and read-vs-write rules. Never reads or mutates Layer-2 employee permissions.
 */
export function evaluateClientSubscriptionFeature({
  subscription,
  role,
  feature,
  requireWrite = false,
}: {
  subscription: SubscriptionSummary | null;
  role?: string | null;
  feature: SubscriptionFeatureKey;
  requireWrite?: boolean;
}): FeatureAccessDecision {
  if (role === "super_admin") {
    return { allowed: true, reason: "allowed", inGracePeriod: false };
  }

  const isOptInPaid = OPT_IN_PAID_FEATURES.has(feature);

  if (!subscription) {
    if (isOptInPaid) {
      return {
        allowed: false,
        reason: "no_subscription",
        inGracePeriod: false,
      };
    }
    if (requireWrite && role !== "owner") {
      return {
        allowed: false,
        reason: "no_subscription",
        inGracePeriod: false,
      };
    }
    return { allowed: true, reason: "allowed", inGracePeriod: false };
  }

  if (subscription.status === "suspended") {
    return { allowed: false, reason: "suspended", inGracePeriod: false };
  }

  if (requireWrite && subscription.status === "expired") {
    return {
      allowed: false,
      reason: "expired_read_only",
      inGracePeriod: false,
    };
  }

  const rawFlag = subscription.features?.[feature];
  const enabled = LEGACY_DEFAULT_ENABLED_FEATURES.has(feature)
    ? rawFlag !== false
    : rawFlag === true;
  if (!enabled) {
    return {
      allowed: false,
      reason: "not_in_plan",
      inGracePeriod: subscription.status === "grace_period",
    };
  }

  return {
    allowed: true,
    reason: "allowed",
    inGracePeriod: subscription.status === "grace_period",
  };
}

/**
 * Reads the tenant's active subscription entitlement from Redux (`state.user.subscription`).
 * Combine independently with `profile.permissions` for employee-level checks (Layer 2).
 */
export function useSubscriptionFeature(
  feature: SubscriptionFeatureKey,
  options: { requireWrite?: boolean } = {},
): FeatureAccessDecision {
  const subscription = useAppSelector((s) => s.user.subscription);
  const role = useAppSelector((s) => s.user.profile?.role);
  return evaluateClientSubscriptionFeature({
    subscription,
    role,
    feature,
    requireWrite: options.requireWrite ?? false,
  });
}
