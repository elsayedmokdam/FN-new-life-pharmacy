import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { PurchaseInvoice } from "../types/purchase_interface";

export const ROUTE_URL = "/purchases";

export const getPurchasesService = async (params: ListParams & { branchId?: string; supplierId?: string; status?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<PurchaseInvoice>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<PurchaseInvoice>>>(`${BASE_URL}/purchases${toQuery(params)}`, { requiredAuthToken: true, token });
};
