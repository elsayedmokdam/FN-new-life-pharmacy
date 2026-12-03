import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { PurchaseInvoice } from "../types/purchase_interface";

export const ROUTE_URL = "/purchases/:id/approve";

export const approvePurchaseService = async (id: string, payload: { idempotencyKey?: string } = {}): Promise<HttpResult<ApiResponse<PurchaseInvoice>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/purchases/${id}/approve`, payload, { requiredAuthToken: true, token });
};
