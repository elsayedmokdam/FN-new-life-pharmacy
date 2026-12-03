import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { OwnerRow, UpdateOwnerPayload } from "../types/owner_interface";

export const ROUTE_URL = "/owners/:id";

export const updateOwnerService = async (id: string, payload: UpdateOwnerPayload): Promise<HttpResult<ApiResponse<OwnerRow>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<OwnerRow>>(`${BASE_URL}/owners/${id}`, payload, { requiredAuthToken: true, token });
};
