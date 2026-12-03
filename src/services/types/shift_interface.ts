import type {
  CashMovementType,
  DiscrepancyStatus,
  PaymentMethod,
  ShiftStatus,
} from "./enums";

export interface ActiveShift {
  _id: string;
  branchId: string;
  branch?: { _id: string; name: string };
  employeeId?: string;
  employee?: { _id: string; fullName: string; email?: string };
  status: ShiftStatus;
  openedAt: string;
  closedAt?: string;
  // Owner-only financial breakdowns (strictly stripped for staff by backend)
  openingCashMinor?: number;
  cashSalesTotalMinor?: number;
  cashRefundsTotalMinor?: number;
  cashExpensesTotalMinor?: number;
  cashDepositsTotalMinor?: number;
  cashWithdrawalsTotalMinor?: number;
  salesCount?: number;
  returnsCount?: number;
}

export interface ShiftRow {
  _id: string;
  branchId?: { _id: string; name: string } | null;
  employeeId?: { _id: string; fullName: string; email?: string } | null;
  status: ShiftStatus;
  openedAt: string;
  closedAt?: string;
  openingCashMinor?: number;
  cashSalesTotalMinor?: number;
  cashRefundsTotalMinor?: number;
  cashExpensesTotalMinor?: number;
  salesCount?: number;
}

export interface ShiftHandover {
  _id: string;
  shiftId?: string;
  branchId?: { _id: string; name: string } | string | null;
  employeeId?: { _id: string; fullName: string } | string | null;
  handedOverAt: string;
  actualCashMinor: number;
  // Owner-only fields (never present on staff blind response)
  expectedCashMinor?: number;
  differenceMinor?: number;
  discrepancyStatus?: DiscrepancyStatus;
  notes?: string;
  status?: string;
}

export interface CashTransactionItem {
  _id: string;
  type: string;
  direction: "in" | "out";
  amountMinor: number;
  paymentMethod: PaymentMethod;
  reason?: string;
  createdAt: string;
}

export interface ShiftDetailPayload {
  shift: ShiftRow;
  handover: ShiftHandover | null;
  cashTransactions: CashTransactionItem[];
}

export interface OpenShiftPayload {
  branchId: string;
  openingCashMinor: number;
}

export interface CashMovementPayload {
  type: CashMovementType;
  amountMinor: number;
  paymentMethod: PaymentMethod;
  reason: string;
}

export interface HandoverShiftPayload {
  actualCashMinor: number;
  notes?: string;
  idempotencyKey?: string;
}
