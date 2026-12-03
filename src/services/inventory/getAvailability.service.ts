import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { CrossBranchAvailabilityItem } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory/availability";

export const getAvailabilityService = async (params: { medicineId?: string; search?: string; barcode?: string } = {}): Promise<HttpResult<ApiResponse<CrossBranchAvailabilityItem[]>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<CrossBranchAvailabilityItem[]>>(`${BASE_URL}/inventory/availability${toQuery(params)}`, { requiredAuthToken: true, token });
};
