import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { PlatformSettings } from "../types/settings_interface";

export const ROUTE_URL = "/settings/platform";

export const updatePlatformSettingsService = async (payload: Partial<PlatformSettings>): Promise<HttpResult<ApiResponse<PlatformSettings>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<PlatformSettings>>(`${BASE_URL}/settings/platform`, payload, { requiredAuthToken: true, token });
};
