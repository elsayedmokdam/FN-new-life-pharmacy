import type { PaymentMethod, UserStatus } from "./enums";
import type { Paginated } from "./api_interface";

export interface ExpenseCategory {
  _id: string;
  name: string;
  nameAr?: string;
  code?: string | null;
  status: UserStatus;
  isDefault?: boolean;
}

export interface Expense {
  _id: string;
  branchId?: { _id: string; name: string } | null;
  categoryId?: { _id: string; name: string; nameAr?: string; code?: string | null } | null;
  amountMinor: number;
  expenseDate: string;
  paidFromDrawer: boolean;
  paymentMethod: PaymentMethod;
  description: string;
  otherDescription?: string;
  expenseGroup?: "operating" | "employee_compensation" | "other";
  sourceType?: "manual" | "employee_bonus" | "employee_salary";
  receiptFileId?:
    | string
    | { _id: string; originalName?: string; mimeType?: string }
    | null;
  status?: "active" | "voided";
  createdBy?: { _id: string; fullName: string } | null;
  createdAt?: string;
}

export type ExpensesPage = Paginated<Expense> & {
  totalExpensesMinor: number;
};

export interface CreateExpenseCategoryPayload {
  name: string;
  nameAr?: string;
}

export interface UpdateExpenseCategoryPayload {
  name?: string;
  nameAr?: string;
  status?: UserStatus;
}

export interface UpdateExpensePayload {
  categoryId?: string;
  amountMinor?: number;
  expenseDate?: string;
  description?: string;
  otherDescription?: string;
}
