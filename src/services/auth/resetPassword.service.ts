import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import type { ApiResponse } from "../types/api_interface";

export const ROUTE_URL = "/auth/reset-password";

export const resetPasswordService = async (payload: { challengeId: string; resetToken: string; newPassword: string; confirmPassword: string }): Promise<HttpResult<ApiResponse>> => {
  return httpClient.post<ApiResponse>(`${BASE_URL}/auth/reset-password`, payload);
};
