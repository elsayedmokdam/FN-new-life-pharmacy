import type { PaymentMethod, SubscriptionStatus, UserStatus } from "./enums";
import type { BranchSummary } from "./auth_interface";
import type { SubscriptionRecord } from "./subscription_interface";

export interface OwnerRow {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  status: UserStatus;
  branchesCount: number;
  staffCount: number;
  createdAt: string;
  subscription?: {
    _id: string;
    planName?: string;
    status: SubscriptionStatus;
    expiresAt: string;
  } | null;
}

export interface OwnerDetail {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  status: UserStatus;
  createdAt: string;
  branches: BranchSummary[];
  staffCount: number;
  subscriptions: SubscriptionRecord[];
}

export interface CreateOwnerPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  businessName?: string;
  planId?: string;
  cashCollectedMinor?: number;
  paymentMethod?: PaymentMethod;
  referenceNote?: string;
}

export interface UpdateOwnerPayload {
  fullName?: string;
  email?: string;
  phone?: string;
}
