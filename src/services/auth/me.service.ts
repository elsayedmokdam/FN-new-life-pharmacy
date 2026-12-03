import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { MePayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/me";

export const meService = async (): Promise<HttpResult<ApiResponse<MePayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<MePayload>>(`${BASE_URL}/auth/me`, { requiredAuthToken: true, token });
};
