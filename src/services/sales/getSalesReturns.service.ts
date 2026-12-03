import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { SaleReturn } from "../types/sale_interface";

export const ROUTE_URL = "/sales/returns";

export const getSalesReturnsService = async (params: ListParams & { branchId?: string; salesInvoiceId?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<SaleReturn>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<SaleReturn>>>(`${BASE_URL}/sales/returns${toQuery(params)}`, { requiredAuthToken: true, token });
};
