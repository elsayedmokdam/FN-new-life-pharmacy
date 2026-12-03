import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import type { ApiResponse } from "../types/api_interface";
import type { VerifyPasswordResetOtpPayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/verify-password-reset-otp";

export const verifyPasswordResetOtpService = async (payload: { challengeId: string; otp: string }): Promise<HttpResult<ApiResponse<VerifyPasswordResetOtpPayload>>> => {
  return httpClient.post<ApiResponse<VerifyPasswordResetOtpPayload>>(`${BASE_URL}/auth/verify-password-reset-otp`, payload);
};
