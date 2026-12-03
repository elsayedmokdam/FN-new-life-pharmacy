import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import type { ApiResponse } from "../types/api_interface";
import type { NotificationItem } from "../types/notification_interface";

export const resolveNotificationService = async (
  id: string,
): Promise<HttpResult<ApiResponse<NotificationItem>>> => {
  const token = await getAccessToken();
  return httpClient.patch<ApiResponse<NotificationItem>>(
    `${BASE_URL}/notifications/${id}/resolve`,
    {},
    { requiredAuthToken: true, token },
  );
};
