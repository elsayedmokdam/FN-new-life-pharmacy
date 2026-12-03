import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { PublicUser, UpdateProfilePayload } from "../types/auth_interface";

export const ROUTE_URL = "/auth/profile";

export const updateProfileService = async (payload: UpdateProfilePayload): Promise<HttpResult<ApiResponse<PublicUser>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<PublicUser>>(`${BASE_URL}/auth/profile`, payload, { requiredAuthToken: true, token });
};
