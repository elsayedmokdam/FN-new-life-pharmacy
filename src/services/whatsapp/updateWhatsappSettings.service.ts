import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { WhatsappSettings } from "../types/settings_interface";

export const ROUTE_URL = "/whatsapp/settings";

export const updateWhatsappSettingsService = async (payload: Partial<WhatsappSettings>): Promise<HttpResult<ApiResponse<WhatsappSettings>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<WhatsappSettings>>(`${BASE_URL}/whatsapp/settings`, payload, { requiredAuthToken: true, token });
};
