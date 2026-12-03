import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreateReturnPayload, SaleReturn } from "../types/sale_interface";

export const ROUTE_URL = "/sales/returns";

export const createSalesReturnService = async (payload: CreateReturnPayload): Promise<HttpResult<ApiResponse<SaleReturn>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<SaleReturn>>(`${BASE_URL}/sales/returns`, payload, { requiredAuthToken: true, token });
};
