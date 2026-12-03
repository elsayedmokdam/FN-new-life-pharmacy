import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ActiveShift, OpenShiftPayload } from "../types/shift_interface";

export const ROUTE_URL = "/shifts/open";

export const openShiftService = async (payload: OpenShiftPayload): Promise<HttpResult<ApiResponse<ActiveShift>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ActiveShift>>(`${BASE_URL}/shifts/open`, payload, { requiredAuthToken: true, token });
};
