import type { Paginated } from "./api_interface";
import type { CustomerLedgerType, CustomerType, PaymentMethod } from "./enums";
import type { SaleInvoice } from "./sale_interface";

export interface Customer {
  _id: string;
  customerCode?: string;
  codeTier?: "3digit" | "overflow_4digit";
  phone: string;
  normalizedPhone: string;
  name?: string;
  customerType?: CustomerType;
  address?: string;
  notes?: string;
  balanceMinor?: number;
  lastTransactionAt?: string;
  status: "active" | "inactive";
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCustomerPayload {
  phone: string;
  name?: string;
  customerType?: CustomerType;
  address?: string;
  notes?: string;
}

export interface UpdateCustomerPayload {
  phone?: string;
  name?: string;
  customerType?: CustomerType;
  address?: string;
  notes?: string;
  status?: "active" | "inactive";
}

export interface CustomerSalesHistory extends Paginated<SaleInvoice> {
  customer: Customer;
}

export interface CustomerLedgerEntry {
  _id: string;
  type: CustomerLedgerType;
  deltaMinor: number;
  balanceBeforeMinor: number;
  balanceAfterMinor: number;
  paymentMethod?: PaymentMethod | null;
  referenceNumber?: string | null;
  note?: string;
  createdAt: string;
  branchId?: { _id: string; name: string } | string | null;
  performedBy?: { _id: string; fullName: string } | string | null;
  salesInvoiceId?: { _id: string; invoiceNumber: string; totalMinor?: number } | string | null;
  salesReturnId?: { _id: string; returnNumber?: string } | string | null;
}

export interface CustomerLedgerPayload extends Paginated<CustomerLedgerEntry> {
  customer: Customer;
  outstandingInvoices: Array<{
    _id: string;
    invoiceNumber: string;
    soldAt: string;
    totalMinor: number;
    paidMinor: number;
    unpaidMinor: number;
    paymentStatus: string;
  }>;
}

export interface RecordCustomerCollectionPayload {
  branchId: string;
  amountMinor: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  note?: string;
  idempotencyKey?: string;
}

export interface CustomerCollectionResult {
  customer: Customer;
  ledgerEntry: CustomerLedgerEntry;
  payment: {
    _id: string;
    paymentMethod: PaymentMethod;
    amountMinor: number;
    referenceNumber?: string | null;
    paidAt: string;
  };
}

export interface AdjustCustomerBalancePayload {
  deltaMinor: number;
  reason: string;
  branchId?: string;
  idempotencyKey?: string;
}
