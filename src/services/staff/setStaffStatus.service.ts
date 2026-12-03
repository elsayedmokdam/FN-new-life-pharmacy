import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { UserStatus } from "../types/enums";
import type { StaffMember } from "../types/staff_interface";

export const ROUTE_URL = "/staff/:id/status";

export const setStaffStatusService = async (id: string, status: UserStatus): Promise<HttpResult<ApiResponse<StaffMember>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<StaffMember>>(`${BASE_URL}/staff/${id}/status`, { status }, { requiredAuthToken: true, token });
};
