import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { Expense, UpdateExpensePayload } from "../types/expense_interface";

export const ROUTE_URL = "/expenses/:id";

export const updateExpenseService = async (id: string, payload: UpdateExpensePayload): Promise<HttpResult<ApiResponse<Expense>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<Expense>>(`${BASE_URL}/expenses/${id}`, payload, { requiredAuthToken: true, token });
};
