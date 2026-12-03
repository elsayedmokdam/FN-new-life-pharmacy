import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";

export const ROUTE_URL = "/expenses/:id/void";

export const voidExpenseService = async (id: string, reason: string): Promise<HttpResult<ApiResponse>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse>(`${BASE_URL}/expenses/${id}/void`, { reason }, { requiredAuthToken: true, token });
};
