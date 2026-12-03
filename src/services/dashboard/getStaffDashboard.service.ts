import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { StaffDashboardPayload } from "../types/dashboard_interface";

export const ROUTE_URL = "/dashboard/staff";

export const getStaffDashboardService = async (params: { branchId?: string } = {}): Promise<HttpResult<ApiResponse<StaffDashboardPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<StaffDashboardPayload>>(`${BASE_URL}/dashboard/staff${toQuery(params)}`, { requiredAuthToken: true, token });
};
