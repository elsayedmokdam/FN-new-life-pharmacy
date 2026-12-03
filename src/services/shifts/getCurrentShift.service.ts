import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { ActiveShift } from "../types/shift_interface";

export const ROUTE_URL = "/shifts/current";

export const getCurrentShiftService = async (params: { branchId?: string } = {}): Promise<HttpResult<ApiResponse<ActiveShift | null>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<ActiveShift | null>>(`${BASE_URL}/shifts/current${toQuery(params)}`, { requiredAuthToken: true, token });
};
