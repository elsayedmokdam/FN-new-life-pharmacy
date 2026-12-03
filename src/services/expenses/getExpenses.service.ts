import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams } from "../types/api_interface";
import type { ExpensesPage } from "../types/expense_interface";

export const ROUTE_URL = "/expenses";

export const getExpensesService = async (params: ListParams & { branchId?: string; categoryId?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<ExpensesPage>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<ExpensesPage>>(`${BASE_URL}/expenses${toQuery(params)}`, { requiredAuthToken: true, token });
};
