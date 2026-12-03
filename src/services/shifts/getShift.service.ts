import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ShiftDetailPayload } from "../types/shift_interface";

export const ROUTE_URL = "/shifts/:id";

export const getShiftService = async (id: string): Promise<HttpResult<ApiResponse<ShiftDetailPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<ShiftDetailPayload>>(`${BASE_URL}/shifts/${id}`, { requiredAuthToken: true, token });
};
