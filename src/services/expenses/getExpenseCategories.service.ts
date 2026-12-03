import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ExpenseCategory } from "../types/expense_interface";

export const ROUTE_URL = "/expenses/categories";

export const getExpenseCategoriesService = async (): Promise<HttpResult<ApiResponse<ExpenseCategory[]>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<ExpenseCategory[]>>(`${BASE_URL}/expenses/categories`, { requiredAuthToken: true, token });
};
