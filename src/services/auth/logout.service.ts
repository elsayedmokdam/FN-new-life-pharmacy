import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";

export const ROUTE_URL = "/auth/logout";

export const logoutService = async (): Promise<HttpResult<ApiResponse>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse>(`${BASE_URL}/auth/logout`, undefined, { requiredAuthToken: true, token });
};
