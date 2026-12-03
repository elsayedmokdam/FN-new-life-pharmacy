import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { BranchSummary } from "../types/auth_interface";
import type { CreateBranchPayload } from "../types/branch_interface";

export const ROUTE_URL = "/branches";

export const createBranchService = async (payload: CreateBranchPayload): Promise<HttpResult<ApiResponse<BranchSummary>>> => {
  const token = await getAccessToken();
  return httpClient.post<ApiResponse<BranchSummary>>(`${BASE_URL}/branches`, payload, { requiredAuthToken: true, token });
};
