import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type { BranchComparisonPayload } from "../types/branch_interface";
import type { Period } from "../types/enums";

export const ROUTE_URL = "/branches/compare";

export const compareBranchesService = async (params: { period?: Period; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<BranchComparisonPayload>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<BranchComparisonPayload>>(`${BASE_URL}/branches/compare${toQuery(params)}`, { requiredAuthToken: true, token });
};
