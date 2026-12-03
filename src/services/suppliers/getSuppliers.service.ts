import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { Supplier } from "../types/supplier_interface";

export const ROUTE_URL = "/suppliers";

export const getSuppliersService = async (params: ListParams & { status?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<Supplier>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<Supplier>>>(`${BASE_URL}/suppliers${toQuery(params)}`, { requiredAuthToken: true, token });
};
