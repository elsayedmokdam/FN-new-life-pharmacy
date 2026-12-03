import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { BranchSummary } from "../types/auth_interface";
import type { BranchStatus } from "../types/enums";

export const ROUTE_URL = "/branches/:id/status";

export const setBranchStatusService = async (id: string, status: BranchStatus): Promise<HttpResult<ApiResponse<BranchSummary>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<BranchSummary>>(`${BASE_URL}/branches/${id}/status`, { status }, { requiredAuthToken: true, token });
};
