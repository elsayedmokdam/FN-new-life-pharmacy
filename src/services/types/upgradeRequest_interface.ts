export type UpgradeRequestStatus =
  | "pending"
  | "contacted"
  | "negotiating"
  | "approved"
  | "rejected"
  | "completed"
  | "cancelled";

export type PreferredContactMethod = "phone" | "whatsapp" | "email";

export interface UpgradeRequestPlanMini {
  planId?: string | null;
  name: string;
  code: string;
  priceMinor: number;
  currency: string;
  durationDays: number;
}

export interface UpgradeRequestOwnerSnapshot {
  fullName: string;
  email: string;
  phone?: string | null;
  pharmacyName: string;
  branchCount: number;
}

export interface UpgradeRequestInternalNote {
  _id: string;
  note: string;
  authorId?: { _id: string; fullName: string; email?: string } | string;
  createdAt: string;
}

export interface UpgradeRequestStatusHistory {
  fromStatus?: string | null;
  toStatus: UpgradeRequestStatus;
  changedBy?: { _id: string; fullName: string; role?: string } | string;
  note?: string | null;
  changedAt: string;
}

export interface SubscriptionUpgradeRequest {
  _id: string;
  referenceNumber: string;
  ownerId: string;
  ownerSnapshot: UpgradeRequestOwnerSnapshot;
  currentSubscriptionId?: string | null;
  currentPlanSnapshot?: UpgradeRequestPlanMini | null;
  requestedPlanId: string;
  requestedPlanSnapshot: UpgradeRequestPlanMini;
  requestedDurationDays?: number | null;
  preferredContactMethod: PreferredContactMethod;
  preferredContactValue?: string | null;
  preferredContactTime?: string | null;
  ownerMessage?: string | null;
  status: UpgradeRequestStatus;
  assignedAdminId?: { _id: string; fullName: string; email?: string } | string | null;
  internalNotes?: UpgradeRequestInternalNote[];
  ownerVisibleNote?: string | null;
  linkedSubscriptionId?: string | null;
  statusHistory?: UpgradeRequestStatusHistory[];
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUpgradeRequestPayload {
  requestedPlanId: string;
  requestedDurationDays?: number;
  preferredContactMethod: PreferredContactMethod;
  preferredContactValue?: string;
  preferredContactTime?: string;
  ownerMessage?: string;
}

export interface UpdateUpgradeRequestPayload {
  status?: UpgradeRequestStatus;
  assignedAdminId?: string | null;
  internalNote?: string;
  ownerVisibleNote?: string | null;
}

export interface UpgradeRequestListResponse {
  count: number;
  data: SubscriptionUpgradeRequest[];
  activeRequest?: SubscriptionUpgradeRequest | null;
  summary?: Record<UpgradeRequestStatus, number>;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
