import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { OwnerDetail } from "../types/owner_interface";

export const ROUTE_URL = "/owners/:id";

export const getOwnerService = async (id: string): Promise<HttpResult<ApiResponse<OwnerDetail>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<OwnerDetail>>(`${BASE_URL}/owners/${id}`, { requiredAuthToken: true, token });
};
