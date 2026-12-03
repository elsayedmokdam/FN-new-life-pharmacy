import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { ActiveSessionItem } from "../types/auth_interface";

export const ROUTE_URL = "/auth/sessions";

export const getSessionsService = async (): Promise<HttpResult<ApiResponse<ActiveSessionItem[]>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<ActiveSessionItem[]>>(`${BASE_URL}/auth/sessions`, { requiredAuthToken: true, token });
};
