import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";

export const ROUTE_URL = "/whatsapp/test";

export const sendTestWhatsappService = async (): Promise<HttpResult<ApiResponse<any>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<any>>(`${BASE_URL}/whatsapp/test`, {}, { requiredAuthToken: true, token });
};
