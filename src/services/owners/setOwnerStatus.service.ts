import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { UserStatus } from "../types/enums";
import type { OwnerRow } from "../types/owner_interface";

export const ROUTE_URL = "/owners/:id/status";

export const setOwnerStatusService = async (id: string, status: UserStatus): Promise<HttpResult<ApiResponse<OwnerRow>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<OwnerRow>>(`${BASE_URL}/owners/${id}/status`, { status }, { requiredAuthToken: true, token });
};
