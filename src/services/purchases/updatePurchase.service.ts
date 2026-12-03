import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { PurchaseInvoice, UpdatePurchasePayload } from "../types/purchase_interface";

export const ROUTE_URL = "/purchases/:id";

export const updatePurchaseService = async (id: string, payload: UpdatePurchasePayload): Promise<HttpResult<ApiResponse<PurchaseInvoice>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<PurchaseInvoice>>(`${BASE_URL}/purchases/${id}`, payload, { requiredAuthToken: true, token });
};
