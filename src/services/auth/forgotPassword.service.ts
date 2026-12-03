import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import type { ApiResponse } from "../types/api_interface";
import type { ForgotPasswordPayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/forgot-password";

export const forgotPasswordService = async (payload: { email: string }): Promise<HttpResult<ApiResponse<ForgotPasswordPayload>>> => {
  return httpClient.post<ApiResponse<ForgotPasswordPayload>>(`${BASE_URL}/auth/forgot-password`, payload);
};
