import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams } from "../types/api_interface";
import type { DeadStockPage } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory/alerts/dead-stock";

export const getDeadStockAlertsService = async (params: ListParams & { branchId?: string; days?: number } = {}): Promise<HttpResult<ApiResponse<DeadStockPage>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<DeadStockPage>>(`${BASE_URL}/inventory/alerts/dead-stock${toQuery(params)}`, { requiredAuthToken: true, token });
};
