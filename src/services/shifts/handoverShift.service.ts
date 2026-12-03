import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { HandoverShiftPayload, ShiftHandover } from "../types/shift_interface";

export const ROUTE_URL = "/shifts/:id/handover";

export const handoverShiftService = async (id: string, payload: HandoverShiftPayload): Promise<HttpResult<ApiResponse<ShiftHandover>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<ShiftHandover>>(`${BASE_URL}/shifts/${id}/handover`, payload, { requiredAuthToken: true, token });
};
