"use server";

import $SERVICE_REPOSITORY from "../service.repo";
import { invalidIdResult, isObjectId } from "../utils/helpers/validators";
import type { ListParams } from "../types/api_interface";
import type { CreateExpenseCategoryPayload, UpdateExpenseCategoryPayload, UpdateExpensePayload } from "../types/expense_interface";

export async function getExpenseCategoriesAction() {
  return $SERVICE_REPOSITORY.Expenses.getCategories();
}

export async function createExpenseCategoryAction(payload: CreateExpenseCategoryPayload) {
  return $SERVICE_REPOSITORY.Expenses.createCategory(payload);
}

export async function updateExpenseCategoryAction(id: string, payload: UpdateExpenseCategoryPayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Expenses.updateCategory(id, payload);
}

export async function getExpensesAction(
  params: ListParams & { branchId?: string; categoryId?: string; from?: string; to?: string } = {},
) {
  return $SERVICE_REPOSITORY.Expenses.getExpenses(params);
}

export async function createExpenseAction(
  payload:
    | FormData
    | {
        branchId: string;
        categoryId: string;
        amountMinor: number;
        expenseDate: string;
        paidFromDrawer?: boolean;
        paymentMethod: "cash";
        description: string;
        otherDescription?: string;
      },
) {
  return $SERVICE_REPOSITORY.Expenses.createExpense(payload);
}

export async function updateExpenseAction(id: string, payload: UpdateExpensePayload) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Expenses.updateExpense(id, payload);
}

export async function voidExpenseAction(id: string, reason: string) {
  if (!isObjectId(id)) return invalidIdResult();
  return $SERVICE_REPOSITORY.Expenses.voidExpense(id, reason);
}
