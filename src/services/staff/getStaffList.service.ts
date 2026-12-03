import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { StaffMember } from "../types/staff_interface";

export const ROUTE_URL = "/staff";

export const getStaffListService = async (params: ListParams & { status?: string; branchId?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<StaffMember>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<StaffMember>>>(`${BASE_URL}/staff${toQuery(params)}`, { requiredAuthToken: true, token });
};
