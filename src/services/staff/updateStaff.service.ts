import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { StaffDetail, UpdateStaffPayload } from "../types/staff_interface";

export const ROUTE_URL = "/staff/:id";

export const updateStaffService = async (id: string, payload: UpdateStaffPayload): Promise<HttpResult<ApiResponse<StaffDetail>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<StaffDetail>>(`${BASE_URL}/staff/${id}`, payload, { requiredAuthToken: true, token });
};
