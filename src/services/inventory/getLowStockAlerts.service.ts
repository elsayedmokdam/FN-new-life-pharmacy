import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { StockRow } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory/alerts/low-stock";

export const getLowStockAlertsService = async (params: { branchId?: string } = {}): Promise<HttpResult<ApiResponse<StockRow[]>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<StockRow[]>>(`${BASE_URL}/inventory/alerts/low-stock${toQuery(params)}`, { requiredAuthToken: true, token });
};
