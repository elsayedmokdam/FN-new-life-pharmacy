import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { SubscriptionRecord } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions/:id/status";

export const setSubscriptionStatusService = async (id: string, payload: { status: "active" | "suspended"; reason?: string }): Promise<HttpResult<ApiResponse<SubscriptionRecord>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<SubscriptionRecord>>(`${BASE_URL}/subscriptions/${id}/status`, payload, { requiredAuthToken: true, token });
};
