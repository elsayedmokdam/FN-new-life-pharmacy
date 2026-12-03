import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { ShiftHandover } from "../types/shift_interface";

export const ROUTE_URL = "/shifts/handovers";

export const getHandoversService = async (params: ListParams & { branchId?: string; employeeId?: string; discrepancyStatus?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<ShiftHandover>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<ShiftHandover>>>(`${BASE_URL}/shifts/handovers${toQuery(params)}`, { requiredAuthToken: true, token });
};
