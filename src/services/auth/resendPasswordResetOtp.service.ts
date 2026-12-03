import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import type { ApiResponse } from "../types/api_interface";
import type { OtpChallengePayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/resend-password-reset-otp";

export const resendPasswordResetOtpService = async (payload: { challengeId: string }): Promise<HttpResult<ApiResponse<OtpChallengePayload>>> => {
  return httpClient.post<ApiResponse<OtpChallengePayload>>(`${BASE_URL}/auth/resend-password-reset-otp`, payload);
};
