import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";

export const ROUTE_URL = "/whatsapp/send-dead-stock-now";

export const sendDeadStockNowService = async (): Promise<HttpResult<ApiResponse<any>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<any>>(`${BASE_URL}/whatsapp/send-dead-stock-now`, {}, { requiredAuthToken: true, token });
};
