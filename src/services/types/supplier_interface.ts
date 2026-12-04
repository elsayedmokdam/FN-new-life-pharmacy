import type { PaymentMethod, SupplierStatus } from "./enums";

export interface Supplier {
  _id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  status: SupplierStatus;
  createdAt?: string;
}

export interface CreateSupplierPayload {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

export interface UpdateSupplierPayload extends Partial<CreateSupplierPayload> {
  status?: SupplierStatus;
}

export interface SupplierFinancialSummary {
  totalPurchasesMinor: number;
  grossPurchasesMinor: number;
  totalCancelledMinor: number;
  totalReturnsMinor: number;
  totalCreditsMinor: number;
  totalPaidMinor: number;
  outstandingPayableMinor: number;
  openingBalanceMinor?: number;
  closingBalanceMinor?: number;
}

export interface SupplierLedgerRow {
  _id: string;
  type:
    | "purchase_approved"
    | "purchase_cancelled"
    | "supplier_payment"
    | "supplier_payment_reversal"
    | "purchase_return_approved"
    | "credit_adjustment";
  deltaMinor: number;
  debitMinor: number;
  creditMinor: number;
  runningBalanceMinor: number;
  referenceNumber?: string | null;
  paymentMethod?: string | null;
  receiptFileId?: string | null;
  description?: string | null;
  occurredAt: string;
  branchId?: { _id: string; name: string } | string | null;
  performedBy?: { _id: string; fullName: string } | string | null;
}

export interface SupplierPayment {
  _id: string;
  paymentNumber: string;
  amountMinor: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string | null;
  paidFromDrawer: boolean;
  receiptFileId?: string | null;
  notes?: string | null;
  paidAt: string;
  status: "active" | "reversed";
  reverseReason?: string | null;
  branchId?: { _id: string; name: string } | string | null;
  recordedBy?: { _id: string; fullName: string } | string | null;
}

export interface SupplierLedgerResponse {
  supplier: Supplier;
  summary: SupplierFinancialSummary;
  payments: SupplierPayment[];
  count: number;
  data: SupplierLedgerRow[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface RecordSupplierPaymentPayload {
  amountMinor: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  paidFromDrawer?: boolean;
  branchId?: string;
  paidAt?: string;
  notes?: string;
  idempotencyKey?: string;
}
