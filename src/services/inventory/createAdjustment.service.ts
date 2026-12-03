import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreateAdjustmentPayload } from "../types/inventory_interface";

export const ROUTE_URL = "/inventory/adjustments";

export const createAdjustmentService = async (payload: CreateAdjustmentPayload): Promise<HttpResult<ApiResponse<any>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<any>>(`${BASE_URL}/inventory/adjustments`, payload, { requiredAuthToken: true, token });
};
