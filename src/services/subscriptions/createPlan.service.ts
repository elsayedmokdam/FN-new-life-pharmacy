import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreatePlanPayload, SubscriptionPlan } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions/plans";

export const createPlanService = async (payload: CreatePlanPayload): Promise<HttpResult<ApiResponse<SubscriptionPlan>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<SubscriptionPlan>>(`${BASE_URL}/subscriptions/plans`, payload, { requiredAuthToken: true, token });
};
