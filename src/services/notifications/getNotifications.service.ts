import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse, ListParams, Paginated } from "../types/api_interface";
import type { NotificationItem } from "../types/notification_interface";

export const ROUTE_URL = "/notifications";

export const getNotificationsService = async (params: ListParams & { unread?: "true" | "false"; status?: "active" | "resolved"; type?: string } = {}): Promise<HttpResult<ApiResponse<Paginated<NotificationItem>>>> => {
  const token = await getAccessToken();
  return httpClient.get<ApiResponse<Paginated<NotificationItem>>>(`${BASE_URL}/notifications${toQuery(params)}`, { requiredAuthToken: true, token });
};
