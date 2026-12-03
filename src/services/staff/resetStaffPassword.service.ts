import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ResetStaffPasswordPayload } from "../types/staff_interface";

export const ROUTE_URL = "/staff/:id/reset-password";

export const resetStaffPasswordService = async (id: string, payload: ResetStaffPasswordPayload): Promise<HttpResult<ApiResponse>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse>(`${BASE_URL}/staff/${id}/reset-password`, payload, { requiredAuthToken: true, token });
};
