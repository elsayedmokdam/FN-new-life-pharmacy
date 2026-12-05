import type {
  DeliveryCollectionStatus,
  DeliveryPersonType,
  DeliveryStatus,
  PaymentMethod,
  SaleUnit,
} from "./enums";
import type { SaleInvoice, SaleReturn } from "./sale_interface";

export interface DeliveryPerson {
  _id: string;
  ownerId: string;
  type: DeliveryPersonType;
  employeeId?: string | null;
  employee?: {
    _id: string;
    fullName: string;
    email?: string;
    phone?: string;
    status?: string;
  } | null;
  branchIds: string[];
  branches?: Array<{ _id: string; name: string }>;
  fullName: string;
  phone: string;
  secondaryPhone?: string | null;
  vehicleType?: string | null;
  plateNumber?: string | null;
  companyName?: string | null;
  companyContactName?: string | null;
  companyContactPhone?: string | null;
  nationalIdMasked?: string | null;
  notes?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface DeliveryAssigneeSnapshot {
  deliveryPersonId?: string | null;
  type: DeliveryPersonType;
  fullName: string;
  phone: string;
  companyName?: string | null;
  vehicleType?: string | null;
  plateNumber?: string | null;
  employeeId?: string | null;
}

export interface DeliveryTimelineEntry {
  status: string;
  at: string;
  by?: string | null;
  note?: string | null;
}

export interface DeliveryCollectionRecord {
  _id: string;
  salesInvoiceId: string;
  branchId: string;
  shiftId?: string | null;
  entryType?: "collection" | "reversal" | "adjustment";
  reversesCollectionId?: string | null;
  isReversed?: boolean;
  expectedAmountMinor: number;
  remainingBeforeMinor?: number;
  collectedAmountMinor: number;
  remainingAfterMinor?: number;
  shortfallMinor: number;
  excessMinor: number;
  shortfallResolution?: "keep_pending" | "customer_unpaid" | "rider_shortage" | null;
  shortfallAttribution?: "customer_unpaid" | "rider_shortage" | null;
  discrepancyReason?: string | null;
  overCollectionApprovedBy?: { _id: string; fullName: string } | string | null;
  paymentMethod: PaymentMethod;
  referenceNumber?: string | null;
  receiptFileId?: string | null;
  notes?: string | null;
  reconciledBy?: { _id: string; fullName: string } | string;
  collectedAt?: string;
  reconciledAt: string;
}

export interface CreateDeliveryPersonPayload {
  type: DeliveryPersonType;
  employeeId?: string;
  branchIds?: string[];
  fullName?: string;
  phone?: string;
  secondaryPhone?: string;
  vehicleType?: string;
  plateNumber?: string;
  companyName?: string;
  companyContactName?: string;
  companyContactPhone?: string;
  nationalId?: string;
  notes?: string;
  isActive?: boolean;
}

export interface UpdateDeliveryPersonPayload {
  type?: DeliveryPersonType;
  branchIds?: string[];
  fullName?: string;
  phone?: string;
  secondaryPhone?: string;
  vehicleType?: string;
  plateNumber?: string;
  companyName?: string;
  companyContactName?: string;
  companyContactPhone?: string;
  nationalId?: string;
  notes?: string;
  isActive?: boolean;
}

export interface PendingDeliveriesResponse {
  count: number;
  summary: {
    pendingCount: number;
    pendingExpectedMinor: number;
    pendingTotalMinor: number;
    pendingCollectedMinor?: number;
    reconciliationRequiredCount?: number;
  };
  data: SaleInvoice[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface DispatchDeliveryPayload {
  deliveryAssigneeId?: string;
  note?: string;
}

export interface UpdateDeliveryStatusPayload {
  deliveryStatus: Extract<
    DeliveryStatus,
    | "preparing"
    | "out_for_delivery"
    | "delivered"
    | "failed"
    | "delivered_awaiting_collection"
    | "returned_awaiting_reconciliation"
  >;
  deliveryAssigneeId?: string;
  note?: string;
}

export interface ReconcileDeliveryPayload {
  collectedAmountMinor: number;
  paymentMethod: PaymentMethod;
  collectedAt?: string;
  referenceNumber?: string;
  shortfallResolution?: "keep_pending" | "customer_unpaid" | "rider_shortage" | null;
  shortfallAttribution?: "customer_unpaid" | "rider_shortage" | null;
  discrepancyReason?: string;
  ownerApproverEmail?: string;
  ownerApproverPassword?: string;
  ownerApprover?: {
    email: string;
    password: string;
  };
  notes?: string;
  idempotencyKey?: string;
}

export interface ReverseDeliveryCollectionPayload {
  reason: string;
  idempotencyKey?: string;
}

export interface FailOrReturnDeliveryPayload {
  outcome?: "failed" | "returned";
  reason: string;
  items?: Array<{
    salesInvoiceItemId: string;
    quantity: number;
    returnUnit?: SaleUnit;
    returnUnitQuantity?: number;
  }>;
  refundPaymentMethod?: PaymentMethod;
  refundToCustomerCreditMinor?: number;
  idempotencyKey?: string;
}

export interface FailOrReturnDeliveryResponse {
  sale: SaleInvoice;
  salesReturn: SaleReturn;
}

export interface CancelDeliveryPayload {
  status?: "cancelled" | "failed";
  reason: string;
}

export type PendingDeliveriesFilterStatus = DeliveryCollectionStatus;
