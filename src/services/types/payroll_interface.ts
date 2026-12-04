import type {
  DeductionTreatment,
  EmployeeAdjustmentStatus,
  EmployeeAdjustmentType,
  PaymentMethod,
  SalaryFrequency,
} from "./enums";

export interface EmployeeSalaryProfile {
  _id: string;
  employeeId: string;
  baseSalaryMinor: number;
  salaryFrequency: SalaryFrequency;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isCurrent: boolean;
  notes?: string | null;
  createdAt?: string;
}

export interface EmployeeAdjustment {
  _id: string;
  employeeId: { _id: string; fullName: string; email?: string; phone?: string } | string;
  branchId?: { _id: string; name: string } | string | null;
  type: EmployeeAdjustmentType;
  deductionTreatment?: DeductionTreatment | null;
  amountMinor: number;
  reason: string;
  effectiveDate: string;
  status: EmployeeAdjustmentStatus;
  requestedBy?: { _id: string; fullName: string } | string;
  decidedBy?: { _id: string; fullName: string } | string | null;
  decidedAt?: string | null;
  decisionReason?: string | null;
  linkedExpenseId?: string | null;
  linkedPayrollPaymentId?: string | null;
  reverseReason?: string | null;
  createdAt?: string;
}

export interface EmployeePayrollPayment {
  _id: string;
  employeeId: string;
  branchId?: { _id: string; name: string } | string | null;
  paymentNumber: string;
  periodLabel?: string | null;
  baseSalaryComponentMinor: number;
  bonusesComponentMinor: number;
  deductionsOffsetMinor: number;
  netPaidMinor: number;
  paymentMethod: PaymentMethod;
  paidFromDrawer: boolean;
  referenceNumber?: string | null;
  notes?: string | null;
  paidAt: string;
  recordedBy?: { _id: string; fullName: string } | string;
}

export interface EmployeeCompensationSummary {
  currentBaseSalaryMinor: number;
  salaryFrequency: SalaryFrequency;
  approvedBonusesMinor: number;
  unpaidApprovedBonusesMinor: number;
  approvedSalaryOffsetDeductionsMinor: number;
  unpaidSalaryOffsetDeductionsMinor: number;
  approvedCashRecoveriesMinor: number;
  pendingApprovalsCount: number;
  totalBasePaidMinor: number;
  totalBonusesPaidMinor: number;
  totalDeductionsOffsetMinor: number;
  totalCashPaidMinor: number;
  outstandingApprovedNetMinor: number;
}

export interface EmployeePayrollOverviewRow {
  employee: {
    _id: string;
    fullName: string;
    email?: string;
    phone?: string;
    status: string;
  };
  salaryProfile: EmployeeSalaryProfile | null;
  summary: EmployeeCompensationSummary;
}

export interface EmployeeFinancialStatement {
  employee: {
    _id: string;
    fullName: string;
    email?: string;
    phone?: string;
    status: string;
  };
  currentSalary: EmployeeSalaryProfile | null;
  salaryHistory: EmployeeSalaryProfile[];
  adjustments: EmployeeAdjustment[];
  payments: EmployeePayrollPayment[];
  summary: EmployeeCompensationSummary;
}

export interface UpsertSalaryPayload {
  baseSalaryMinor: number;
  salaryFrequency: SalaryFrequency;
  effectiveFrom?: string;
  notes?: string;
}

export interface CreateAdjustmentPayload {
  employeeId: string;
  branchId?: string;
  type: EmployeeAdjustmentType;
  deductionTreatment?: DeductionTreatment | null;
  amountMinor: number;
  reason: string;
  effectiveDate?: string;
  idempotencyKey?: string;
}

export interface RecordPayrollPaymentPayload {
  periodLabel?: string;
  baseSalaryComponentMinor: number;
  adjustmentIds?: string[];
  paymentMethod: PaymentMethod;
  paidFromDrawer?: boolean;
  branchId?: string;
  referenceNumber?: string;
  paidAt?: string;
  notes?: string;
  idempotencyKey?: string;
}
