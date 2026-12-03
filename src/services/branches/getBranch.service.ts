import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { BranchSummary } from "../types/auth_interface";

export const ROUTE_URL = "/branches/:id";

export const getBranchService = async (id: string): Promise<HttpResult<ApiResponse<BranchSummary>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<BranchSummary>>(`${BASE_URL}/branches/${id}`, { requiredAuthToken: true, token });
};
