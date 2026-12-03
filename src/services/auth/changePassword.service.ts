import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ChangePasswordPayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/change-password";

export const changePasswordService = async (payload: ChangePasswordPayload): Promise<HttpResult<ApiResponse>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse>(`${BASE_URL}/auth/change-password`, payload, { requiredAuthToken: true, token });
};
