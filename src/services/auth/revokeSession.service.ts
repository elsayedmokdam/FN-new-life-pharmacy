import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";

export const ROUTE_URL = "/auth/sessions/:id";

export const revokeSessionService = async (id: string): Promise<HttpResult<ApiResponse>> => {
  const token = await getAccessToken();
  return httpClient.delete<ApiResponse>(`${BASE_URL}/auth/sessions/${id}`, { requiredAuthToken: true, token });
};
