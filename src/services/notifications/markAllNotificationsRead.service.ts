import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";

export const ROUTE_URL = "/notifications/read-all";

export const markAllNotificationsReadService = async (): Promise<HttpResult<ApiResponse>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse>(`${BASE_URL}/notifications/read-all`, undefined, { requiredAuthToken: true, token });
};
