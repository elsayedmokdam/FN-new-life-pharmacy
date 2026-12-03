import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { AdminDashboardPayload } from "../types/dashboard_interface";

export const ROUTE_URL = "/dashboard/admin";

export const getAdminDashboardService = async (): Promise<HttpResult<ApiResponse<AdminDashboardPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<AdminDashboardPayload>>(`${BASE_URL}/dashboard/admin`, { requiredAuthToken: true, token });
};
