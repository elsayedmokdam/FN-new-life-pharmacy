import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { ExpiryAlertsPayload } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory/alerts/expiry";

export const getExpiryAlertsService = async (params: { branchId?: string; days?: number } = {}): Promise<HttpResult<ApiResponse<ExpiryAlertsPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<ExpiryAlertsPayload>>(`${BASE_URL}/inventory/alerts/expiry${toQuery(params)}`, { requiredAuthToken: true, token });
};
