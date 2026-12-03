import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreateStaffPayload, StaffDetail } from "../types/staff_interface";

export const ROUTE_URL = "/staff";

export const createStaffService = async (payload: CreateStaffPayload): Promise<HttpResult<ApiResponse<StaffDetail>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<StaffDetail>>(`${BASE_URL}/staff`, payload, { requiredAuthToken: true, token });
};
