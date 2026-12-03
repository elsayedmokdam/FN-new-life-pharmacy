import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { StockRow } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory";

export const getInventoryService = async (params: ListParams & { branchId?: string; stockStatus?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<StockRow>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<StockRow>>>(`${BASE_URL}/inventory${toQuery(params)}`, { requiredAuthToken: true, token });
};
