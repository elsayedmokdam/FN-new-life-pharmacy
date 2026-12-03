import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { SubscriptionPlan, UpdatePlanPayload } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions/plans/:id";

export const updatePlanService = async (id: string, payload: UpdatePlanPayload): Promise<HttpResult<ApiResponse<SubscriptionPlan>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<SubscriptionPlan>>(`${BASE_URL}/subscriptions/plans/${id}`, payload, { requiredAuthToken: true, token });
};
