import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { Supplier, UpdateSupplierPayload } from "../types/supplier_interface";

export const ROUTE_URL = "/suppliers/:id";

export const updateSupplierService = async (id: string, payload: UpdateSupplierPayload): Promise<HttpResult<ApiResponse<Supplier>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<Supplier>>(`${BASE_URL}/suppliers/${id}`, payload, { requiredAuthToken: true, token });
};
