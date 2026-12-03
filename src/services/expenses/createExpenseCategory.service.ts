import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreateExpenseCategoryPayload, ExpenseCategory } from "../types/expense_interface";

export const ROUTE_URL = "/expenses/categories";

export const createExpenseCategoryService = async (payload: CreateExpenseCategoryPayload): Promise<HttpResult<ApiResponse<ExpenseCategory>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ExpenseCategory>>(`${BASE_URL}/expenses/categories`, payload, { requiredAuthToken: true, token });
};
