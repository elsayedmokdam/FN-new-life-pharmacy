import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ExpenseCategory, UpdateExpenseCategoryPayload } from "../types/expense_interface";

export const ROUTE_URL = "/expenses/categories/:id";

export const updateExpenseCategoryService = async (id: string, payload: UpdateExpenseCategoryPayload): Promise<HttpResult<ApiResponse<ExpenseCategory>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<ExpenseCategory>>(`${BASE_URL}/expenses/categories/${id}`, payload, { requiredAuthToken: true, token });
};
