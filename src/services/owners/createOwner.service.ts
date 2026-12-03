import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { CreateOwnerPayload, OwnerRow } from "../types/owner_interface";

export const ROUTE_URL = "/owners";

export const createOwnerService = async (payload: CreateOwnerPayload): Promise<HttpResult<ApiResponse<OwnerRow>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<OwnerRow>>(`${BASE_URL}/owners`, payload, { requiredAuthToken: true, token });
};
