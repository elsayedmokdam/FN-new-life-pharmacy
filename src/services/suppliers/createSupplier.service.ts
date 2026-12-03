import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreateSupplierPayload, Supplier } from "../types/supplier_interface";

export const ROUTE_URL = "/suppliers";

export const createSupplierService = async (payload: CreateSupplierPayload): Promise<HttpResult<ApiResponse<Supplier>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<Supplier>>(`${BASE_URL}/suppliers`, payload, { requiredAuthToken: true, token });
};
