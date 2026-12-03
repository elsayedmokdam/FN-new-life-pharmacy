import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { SubscriptionRecord } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions";

export const getSubscriptionsService = async (params: ListParams & { status?: string; ownerId?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<SubscriptionRecord>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<SubscriptionRecord>>>(`${BASE_URL}/subscriptions${toQuery(params)}`, { requiredAuthToken: true, token });
};
