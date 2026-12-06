import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";

export type AnnouncementType =
  | "platform_update"
  | "new_feature"
  | "maintenance"
  | "important_notice"
  | "security_notice"
  | "promotion";

export type AnnouncementPriority = "info" | "important" | "critical";
export type AnnouncementTargetScope = "all" | "plans" | "owners";
export type AnnouncementStatus = "draft" | "published" | "archived";

export interface ActiveAnnouncement {
  _id: string;
  title: string;
  titleAr?: string | null;
  body: string;
  bodyAr?: string | null;
  type: AnnouncementType;
  priority: AnnouncementPriority;
  actionUrl?: string | null;
  actionLabel?: string | null;
  actionLabelAr?: string | null;
  publishAt: string;
  expiresAt?: string | null;
  isRead: boolean;
  isDismissed: boolean;
  canDismiss: boolean;
}

export interface AdminAnnouncement {
  _id: string;
  title: string;
  titleAr?: string | null;
  body: string;
  bodyAr?: string | null;
  type: AnnouncementType;
  priority: AnnouncementPriority;
  targetScope: AnnouncementTargetScope;
  targetPlanIds?: string[];
  targetOwnerIds?: string[];
  actionUrl?: string | null;
  actionLabel?: string | null;
  actionLabelAr?: string | null;
  publishAt: string;
  expiresAt?: string | null;
  status: AnnouncementStatus;
  createdAt: string;
}

export const AnnouncementsRepo = {
  getActive: async (): Promise<HttpResult<ApiResponse<ActiveAnnouncement[]>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<ActiveAnnouncement[]>>(
      `${BASE_URL}/announcements/active`,
      { requiredAuthToken: true, token },
    );
  },

  markRead: async (id: string): Promise<HttpResult<ApiResponse<unknown>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<unknown>>(
      `${BASE_URL}/announcements/${id}/read`,
      {},
      { requiredAuthToken: true, token },
    );
  },

  dismiss: async (id: string): Promise<HttpResult<ApiResponse<unknown>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<unknown>>(
      `${BASE_URL}/announcements/${id}/dismiss`,
      {},
      { requiredAuthToken: true, token },
    );
  },

  listAdmin: async (
    params: Record<string, unknown> = {},
  ): Promise<
    HttpResult<
      ApiResponse<{
        count: number;
        data: AdminAnnouncement[];
        meta: { page: number; limit: number; total: number; totalPages: number };
      }>
    >
  > => {
    const token = await getAccessToken();
    return httpClient.get(`${BASE_URL}/announcements${toQuery(params)}`, {
      requiredAuthToken: true,
      token,
    });
  },

  createAdmin: async (
    payload: Partial<AdminAnnouncement>,
  ): Promise<HttpResult<ApiResponse<AdminAnnouncement>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<AdminAnnouncement>>(
      `${BASE_URL}/announcements`,
      payload,
      { requiredAuthToken: true, token },
    );
  },

  updateAdmin: async (
    id: string,
    payload: Partial<AdminAnnouncement>,
  ): Promise<HttpResult<ApiResponse<AdminAnnouncement>>> => {
    const token = await getAccessToken();
    return httpClient.patch<ApiResponse<AdminAnnouncement>>(
      `${BASE_URL}/announcements/${id}`,
      payload,
      { requiredAuthToken: true, token },
    );
  },
};
