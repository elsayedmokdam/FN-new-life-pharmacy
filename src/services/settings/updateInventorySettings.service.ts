import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { InventorySettings } from "../types/settings_interface";

export const ROUTE_URL = "/settings/inventory";

export const updateInventorySettingsService = async (payload: Partial<InventorySettings>): Promise<HttpResult<ApiResponse<InventorySettings>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<InventorySettings>>(`${BASE_URL}/settings/inventory`, payload, { requiredAuthToken: true, token });
};
