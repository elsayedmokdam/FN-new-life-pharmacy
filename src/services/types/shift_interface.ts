import type {
  AttendanceStatus,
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

export interface ShiftSchedule {
  _id: string;
  branchId: { _id: string; name: string } | string;
  name: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  assignedEmployeeIds: Array<
    { _id: string; fullName: string; email?: string; phone?: string } | string
  >;
  graceMinutesOverride?: number | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  allowOverlapOverride?: boolean;
  isActive: boolean;
  notes?: string | null;
  createdAt?: string;
}

export interface CreateShiftSchedulePayload {
  branchId: string;
  name: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  assignedEmployeeIds: string[];
  graceMinutesOverride?: number | null;
  effectiveFrom?: string;
  effectiveTo?: string;
  allowOverlapOverride?: boolean;
  isActive?: boolean;
  notes?: string;
}

export type UpdateShiftSchedulePayload = Partial<CreateShiftSchedulePayload>;

export interface ShiftAttendanceRecord {
  _id: string;
  branchId: { _id: string; name: string } | string;
  scheduleId: string;
  employeeId: { _id: string; fullName: string; email?: string; phone?: string } | string;
  businessDate: string;
  scheduleNameSnapshot?: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  graceMinutes: number;
  status: AttendanceStatus;
  linkedShiftId?: { _id: string; openedAt: string; closedAt?: string; status: string } | string | null;
  actualOpenedAt?: string | null;
  delayMinutes: number;
  excusedReason?: string | null;
}
