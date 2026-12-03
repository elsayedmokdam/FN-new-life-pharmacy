import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { SubscriptionCashCollection, SubscriptionRecord } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions/:id/renew";

export const renewSubscriptionService = async (id: string, payload: FormData | { planId?: string; durationDays?: number; amountMinor: number; collectedAt?: string; paymentMethod: "cash"; referenceNote?: string }): Promise<HttpResult<ApiResponse<{ subscription: SubscriptionRecord; cashCollection: SubscriptionCashCollection }>>> => {
  const token = await getAccessToken();
  if (typeof FormData !== "undefined" && payload instanceof FormData) {
    return httpClient.postForm(`${BASE_URL}/subscriptions/${id}/renew`, payload, { requiredAuthToken: true, token });
  }
  return httpClient.post(`${BASE_URL}/subscriptions/${id}/renew`, payload, { requiredAuthToken: true, token });
};
