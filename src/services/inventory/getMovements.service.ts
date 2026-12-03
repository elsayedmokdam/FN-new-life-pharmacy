import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { StockMovementRow } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory/movements";

export const getMovementsService = async (params: ListParams & { branchId?: string; medicineId?: string; type?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<StockMovementRow>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<StockMovementRow>>>(`${BASE_URL}/inventory/movements${toQuery(params)}`, { requiredAuthToken: true, token });
};
