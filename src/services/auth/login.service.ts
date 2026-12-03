import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import type { ApiResponse } from "../types/api_interface";
import type { LoginResponsePayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/login";

export const loginService = async (payload: { email: string; password: string }): Promise<HttpResult<ApiResponse<LoginResponsePayload>>> => {
  return httpClient.post<ApiResponse<LoginResponsePayload>>(`${BASE_URL}/auth/login`, payload);
};
