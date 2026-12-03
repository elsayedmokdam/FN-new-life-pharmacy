import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { SaleInvoice } from "../types/sale_interface";

export const ROUTE_URL = "/sales/:id";

export const getSaleService = async (id: string): Promise<HttpResult<ApiResponse<SaleInvoice>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<SaleInvoice>>(`${BASE_URL}/sales/${id}`, { requiredAuthToken: true, token });
};
