import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { BusinessSettings } from "../types/settings_interface";

export const ROUTE_URL = "/settings/business";

export const updateBusinessSettingsService = async (payload: Partial<BusinessSettings>): Promise<HttpResult<ApiResponse<BusinessSettings>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<BusinessSettings>>(`${BASE_URL}/settings/business`, payload, { requiredAuthToken: true, token });
};
