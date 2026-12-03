import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import type { ApiResponse } from "../types/api_interface";
import type { LoginSuccessPayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/verify-otp";

export const verifyOtpService = async (payload: { challengeId: string; otp: string }): Promise<HttpResult<ApiResponse<LoginSuccessPayload>>> => {
  return httpClient.post<ApiResponse<LoginSuccessPayload>>(`${BASE_URL}/auth/verify-otp`, payload);
};
