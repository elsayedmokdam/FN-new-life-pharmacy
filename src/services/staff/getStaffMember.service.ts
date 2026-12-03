import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { StaffDetail } from "../types/staff_interface";

export const ROUTE_URL = "/staff/:id";

export const getStaffMemberService = async (id: string): Promise<HttpResult<ApiResponse<StaffDetail>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<StaffDetail>>(`${BASE_URL}/staff/${id}`, { requiredAuthToken: true, token });
};
