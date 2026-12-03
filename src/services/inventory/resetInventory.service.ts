import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ResetInventoryPayload, ResetInventoryResult } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory/reset";

export const resetInventoryService = async (payload: ResetInventoryPayload): Promise<HttpResult<ApiResponse<ResetInventoryResult>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ResetInventoryResult>>(`${BASE_URL}/inventory/reset`, payload, { requiredAuthToken: true, token });
};
