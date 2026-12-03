import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, Paginated, PaginationParams } from "../types/api_interface";
import type { LoginHistoryItem } from "../types/auth_interface";

export const ROUTE_URL = "/auth/login-history";

export const getLoginHistoryService = async (params: PaginationParams = {}): Promise<HttpResult<ApiResponse<Paginated<LoginHistoryItem>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<LoginHistoryItem>>>(`${BASE_URL}/auth/login-history${toQuery(params)}`, { requiredAuthToken: true, token });
};
