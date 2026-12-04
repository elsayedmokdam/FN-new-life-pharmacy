import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { Expense } from "../types/expense_interface";

export const ROUTE_URL = "/expenses";

export const createExpenseService = async (payload: FormData | { branchId: string; categoryId: string; amountMinor: number; expenseDate: string; paidFromDrawer?: boolean; paymentMethod: "cash"; description: string; otherDescription?: string }): Promise<HttpResult<ApiResponse<Expense>>> => {
  const token = await getAccessToken();
  if (typeof FormData !== "undefined" && payload instanceof FormData) {
    return httpClient.postForm<ApiResponse<Expense>>(`${BASE_URL}/expenses`, payload, { requiredAuthToken: true, token });
  }
  return httpClient.post<ApiResponse<Expense>>(`${BASE_URL}/expenses`, payload, { requiredAuthToken: true, token });
};
