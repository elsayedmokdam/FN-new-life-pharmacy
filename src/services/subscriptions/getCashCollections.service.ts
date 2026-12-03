import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams } from "../types/api_interface";
import type { CashCollectionsPage } from "../types/subscription_interface";

export const ROUTE_URL = "/subscriptions/cash-collections";

export const getCashCollectionsService = async (params: ListParams & { ownerId?: string; recordedBy?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<CashCollectionsPage>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<CashCollectionsPage>>(`${BASE_URL}/subscriptions/cash-collections${toQuery(params)}`, { requiredAuthToken: true, token });
};
