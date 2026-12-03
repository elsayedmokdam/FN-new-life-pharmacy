import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { SubscriptionPlan } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions/plans";

export const getPlansService = async (params: { status?: string } = {}): Promise<HttpResult<ApiResponse<SubscriptionPlan[]>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<SubscriptionPlan[]>>(`${BASE_URL}/subscriptions/plans${toQuery(params)}`, { requiredAuthToken: true, token });
};
