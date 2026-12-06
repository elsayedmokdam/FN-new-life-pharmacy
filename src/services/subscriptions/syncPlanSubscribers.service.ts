import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { SyncPlanSubscribersResult } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions/plans/:id/sync-subscribers";

export const syncPlanSubscribersService = async (
  id: string,
  payload: { confirm: true; reason?: string },
): Promise<HttpResult<ApiResponse<SyncPlanSubscribersResult>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<SyncPlanSubscribersResult>>(
    `${BASE_URL}/subscriptions/plans/${id}/sync-subscribers`,
    payload,
    { requiredAuthToken: true, token },
  );
};
