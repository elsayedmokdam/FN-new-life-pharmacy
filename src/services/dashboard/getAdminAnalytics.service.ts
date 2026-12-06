import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { AdminPlatformAnalyticsPayload } from "../types/dashboard_interface";

export const getAdminAnalyticsService = async (): Promise<
  HttpResult<ApiResponse<AdminPlatformAnalyticsPayload>>
> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<AdminPlatformAnalyticsPayload>>(
    `${BASE_URL}/dashboard/admin/analytics`,
    { requiredAuthToken: true, token },
  );
};
