import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type {
  AdminPlatformContact,
  PublicPlatformContact,
  UpdatePlatformContactPayload,
} from "../types/settings_interface";

export const getPublicSignInContactService = async (): Promise<
  HttpResult<ApiResponse<PublicPlatformContact>>
> => {
  return httpClient.get<ApiResponse<PublicPlatformContact>>(
    `${BASE_URL}/settings/public/contact`,
    { requiredAuthToken: false },
  );
};

export const getPlatformContactService = async (): Promise<
  HttpResult<ApiResponse<PublicPlatformContact | AdminPlatformContact>>
> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<PublicPlatformContact | AdminPlatformContact>>(
    `${BASE_URL}/settings/platform/contact`,
    { requiredAuthToken: true, token },
  );
};

export const updatePlatformContactService = async (
  payload: UpdatePlatformContactPayload,
): Promise<HttpResult<ApiResponse<AdminPlatformContact>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<AdminPlatformContact>>(
    `${BASE_URL}/settings/platform/contact`,
    payload,
    { requiredAuthToken: true, token },
  );
};
