import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { NotificationItem } from "../types/notification_interface";

export const ROUTE_URL = "/notifications/:id/read";

export const markNotificationReadService = async (id: string): Promise<HttpResult<ApiResponse<NotificationItem>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<NotificationItem>>(`${BASE_URL}/notifications/${id}/read`, undefined, { requiredAuthToken: true, token });
};
