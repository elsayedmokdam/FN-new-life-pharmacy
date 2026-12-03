import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { BranchSummary } from "../types/auth_interface";
import type { UpdateBranchPayload } from "../types/branch_interface";

export const ROUTE_URL = "/branches/:id";

export const updateBranchService = async (id: string, payload: UpdateBranchPayload): Promise<HttpResult<ApiResponse<BranchSummary>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<BranchSummary>>(`${BASE_URL}/branches/${id}`, payload, { requiredAuthToken: true, token });
};
