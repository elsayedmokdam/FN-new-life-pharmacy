import type {
  PaymentMethod,
  SubscriptionPlanStatus,
  SubscriptionStatus,
} from "./enums";
import type { SubscriptionFeatures } from "./auth_interface";
import type { Paginated } from "./api_interface";

export interface SubscriptionPlan {
  _id: string;
  name: string;
  code: string;
  description?: string;
  priceMinor: number;
  currency: string;
  durationDays: number;
  maxBranches: number;
  maxStaff: number;
  monthlyOcrQuota: number;
  monthlyPrescriptionAiQuota?: number;
  monthlyWhatsappQuota: number;
  features: SubscriptionFeatures;
  status: SubscriptionPlanStatus;
  createdAt?: string;
}

export interface CreatePlanPayload {
  name: string;
  code: string;
  description?: string;
  priceMinor: number;
  currency?: string;
  durationDays: number;
  maxBranches: number;
  maxStaff: number;
  monthlyOcrQuota?: number;
  monthlyPrescriptionAiQuota?: number;
  monthlyWhatsappQuota?: number;
  features?: Partial<SubscriptionFeatures>;
}

export interface UpdatePlanPayload {
  name?: string;
  description?: string;
  priceMinor?: number;
  durationDays?: number;
  maxBranches?: number;
  maxStaff?: number;
  monthlyOcrQuota?: number;
  monthlyPrescriptionAiQuota?: number;
  monthlyWhatsappQuota?: number;
  features?: Partial<SubscriptionFeatures>;
  status?: SubscriptionPlanStatus;
}

export interface SyncPlanSubscribersResult {
  planId: string;
  planCode: string;
  planName: string;
  syncedFeatures: SubscriptionFeatures;
  monthlyPrescriptionAiQuota: number;
  matchedCount: number;
  affectedSubscriptionsCount: number;
}

export interface SubscriptionRecord {
  _id: string;
  ownerId?:
    | string
    | {
        _id: string;
        fullName: string;
        email?: string;
        phone?: string;
        status?: string;
      };
  planId?: string;
  planSnapshot?: {
    name: string;
    code?: string;
    priceMinor: number;
    currency?: string;
    durationDays?: number;
    maxBranches?: number;
    maxStaff?: number;
    monthlyOcrQuota?: number;
    monthlyPrescriptionAiQuota?: number;
    monthlyWhatsappQuota?: number;
    features?: SubscriptionFeatures;
  };
  startsAt?: string;
  expiresAt: string;
  graceEndsAt?: string;
  status: SubscriptionStatus;
  effectiveStatus: SubscriptionStatus;
  createdAt?: string;
}

export interface SubscriptionCashCollection {
  _id: string;
  receiptNumber: string;
  ownerId?: { _id: string; fullName: string; email?: string } | null;
  subscriptionId?: string;
  amountMinor: number;
  currency: string;
  paymentMethod: PaymentMethod;
  collectedAt: string;
  referenceNote?: string;
  voucherFileId?: string;
  recordedBy?: { _id: string; fullName: string } | null;
  createdAt?: string;
}

export type CashCollectionsPage = Paginated<SubscriptionCashCollection> & {
  totalCollectedMinor: number;
};

export interface MySubscriptionPayload {
  subscription: SubscriptionRecord | null;
  usage: {
    branchesUsed: number;
    maxBranches: number;
    staffUsed: number;
    maxStaff: number;
    ocrUsedThisMonth: number;
    monthlyOcrQuota: number;
    prescriptionAiUsedThisMonth?: number;
    monthlyPrescriptionAiQuota?: number;
    whatsappUsedThisMonth: number;
    monthlyWhatsappQuota: number;
  };
  cashCollections: SubscriptionCashCollection[];
}
