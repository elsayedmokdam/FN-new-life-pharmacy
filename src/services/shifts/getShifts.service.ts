import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { ShiftRow } from "../types/shift_interface";

export const ROUTE_URL = "/shifts";

export const getShiftsService = async (params: ListParams & { branchId?: string; employeeId?: string; status?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<ShiftRow>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<ShiftRow>>>(`${BASE_URL}/shifts${toQuery(params)}`, { requiredAuthToken: true, token });
};
