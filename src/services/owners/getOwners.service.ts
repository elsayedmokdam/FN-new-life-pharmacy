import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { OwnerRow } from "../types/owner_interface";

export const ROUTE_URL = "/owners";

export const getOwnersService = async (params: ListParams & { status?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<OwnerRow>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<OwnerRow>>>(`${BASE_URL}/owners${toQuery(params)}`, { requiredAuthToken: true, token });
};
