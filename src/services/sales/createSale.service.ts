import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreateSalePayload, SaleInvoice } from "../types/sale_interface";

export const ROUTE_URL = "/sales";

export const createSaleService = async (payload: CreateSalePayload): Promise<HttpResult<ApiResponse<SaleInvoice>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<SaleInvoice>>(`${BASE_URL}/sales`, payload, { requiredAuthToken: true, token });
};
