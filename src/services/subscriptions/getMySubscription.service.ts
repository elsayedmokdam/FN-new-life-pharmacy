import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { MySubscriptionPayload } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions/my";

export const getMySubscriptionService = async (): Promise<HttpResult<ApiResponse<MySubscriptionPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<MySubscriptionPayload>>(`${BASE_URL}/subscriptions/my`, { requiredAuthToken: true, token });
};
