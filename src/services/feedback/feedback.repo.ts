import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";

export type FeedbackCategory =
  | "feature_request"
  | "improvement"
  | "general_feedback"
  | "bug_report";

export type FeedbackStatus =
  | "under_review"
  | "planned"
  | "implemented"
  | "rejected";

export interface PlatformFeedbackItem {
  _id: string;
  referenceNumber: string;
  ownerId: string;
  pharmacyNameSnapshot?: string;
  ownerNameSnapshot?: string;
  category: FeedbackCategory;
  title: string;
  description: string;
  moduleArea?: string | null;
  status: FeedbackStatus;
  internalNotes?: Array<{ _id: string; note: string; createdAt: string }>;
  adminResponse?: string | null;
  respondedAt?: string | null;
  createdAt: string;
}

export interface FeedbackListResponse {
  count: number;
  data: PlatformFeedbackItem[];
  summary?: Record<FeedbackStatus, number>;
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export const FeedbackRepo = {
  submit: async (payload: {
    category: FeedbackCategory;
    title: string;
    description: string;
    moduleArea?: string;
  }): Promise<HttpResult<ApiResponse<PlatformFeedbackItem>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<PlatformFeedbackItem>>(
      `${BASE_URL}/feedback`,
      payload,
      { requiredAuthToken: true, token },
    );
  },

  listMy: async (
    params: Record<string, unknown> = {},
  ): Promise<HttpResult<ApiResponse<FeedbackListResponse>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<FeedbackListResponse>>(
      `${BASE_URL}/feedback/my${toQuery(params)}`,
      { requiredAuthToken: true, token },
    );
  },

  listAdmin: async (
    params: Record<string, unknown> = {},
  ): Promise<HttpResult<ApiResponse<FeedbackListResponse>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<FeedbackListResponse>>(
      `${BASE_URL}/feedback${toQuery(params)}`,
      { requiredAuthToken: true, token },
    );
  },

  updateAdmin: async (
    id: string,
    payload: {
      status?: FeedbackStatus;
      category?: FeedbackCategory;
      internalNote?: string;
      adminResponse?: string | null;
    },
  ): Promise<HttpResult<ApiResponse<PlatformFeedbackItem>>> => {
    const token = await getAccessToken();
    return httpClient.patch<ApiResponse<PlatformFeedbackItem>>(
      `${BASE_URL}/feedback/${id}`,
      payload,
      { requiredAuthToken: true, token },
    );
  },
};
