import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { OwnerDashboardPayload } from "../types/dashboard_interface";
import type { Period } from "../types/enums";

export const ROUTE_URL = "/dashboard/owner";

export const getOwnerDashboardService = async (params: { period?: Period; from?: string; to?: string; branchId?: string; employeeId?: string } = {}): Promise<HttpResult<ApiResponse<OwnerDashboardPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<OwnerDashboardPayload>>(`${BASE_URL}/dashboard/owner${toQuery(params)}`, { requiredAuthToken: true, token });
};
