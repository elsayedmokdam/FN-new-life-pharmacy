import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { PurchaseInvoice } from "../types/purchase_interface";

export const ROUTE_URL = "/purchases/:id/reject";

export const rejectPurchaseService = async (
  id: string,
  reason: string,
): Promise<HttpResult<ApiResponse<PurchaseInvoice>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<PurchaseInvoice>>(
    `${BASE_URL}/purchases/${id}/reject`,
    { reason },
    { requiredAuthToken: true, token },
  );
};
