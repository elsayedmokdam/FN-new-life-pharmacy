import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { ActivityLogItem } from "../types/notification_interface";

export const ROUTE_URL = "/activity-logs";

export const getActivityLogsService = async (params: ListParams & { action?: string; entityType?: string; entityId?: string; branchId?: string; userId?: string; from?: string; to?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<ActivityLogItem>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<ActivityLogItem>>>(`${BASE_URL}/activity-logs${toQuery(params)}`, { requiredAuthToken: true, token });
};
