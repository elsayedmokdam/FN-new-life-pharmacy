import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { BranchSummary } from "../types/auth_interface";

export const ROUTE_URL = "/branches";

export const getBranchesService = async (params: ListParams & { status?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<BranchSummary>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<BranchSummary>>>(`${BASE_URL}/branches${toQuery(params)}`, { requiredAuthToken: true, token });
};
