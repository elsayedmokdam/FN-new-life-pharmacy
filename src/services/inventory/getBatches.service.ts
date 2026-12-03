import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { BatchRow } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory/batches";

export const getBatchesService = async (params: ListParams & { branchId?: string; medicineId?: string; status?: string; expiringWithinDays?: number; expiredOnly?: "true" | "false" } = {}): Promise<HttpResult<ApiResponse<Paginated<BatchRow>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<BatchRow>>>(`${BASE_URL}/inventory/batches${toQuery(params)}`, { requiredAuthToken: true, token });
};
