import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { SaleInvoice } from "../types/sale_interface";

export const ROUTE_URL = "/sales";

export const getSalesService = async (params: ListParams & { branchId?: string; shiftId?: string; cashierId?: string; status?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<SaleInvoice>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<SaleInvoice>>>(`${BASE_URL}/sales${toQuery(params)}`, { requiredAuthToken: true, token });
};
