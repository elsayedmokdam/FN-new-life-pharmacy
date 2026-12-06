import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";

export interface HelpArticle {
  id: string;
  category: string;
  title: string;
  titleAr: string;
  summary: string;
  summaryAr: string;
  steps: string[];
  stepsAr: string[];
  actionUrl?: string;
  tags: string[];
}

export interface HelpArticlesResponse {
  version: string;
  categories: string[];
  count: number;
  data: HelpArticle[];
}

export type SupportTicketStatus =
  | "open"
  | "in_progress"
  | "waiting_for_owner"
  | "resolved"
  | "closed";

export type SupportTicketCategory =
  | "technical"
  | "billing_subscription"
  | "onboarding"
  | "inventory_pos"
  | "feature_question"
  | "other";

export type SupportTicketPriority = "low" | "normal" | "high" | "urgent";

export interface SupportTicketMessage {
  _id: string;
  senderRole: "super_admin" | "owner" | "staff";
  senderName?: string;
  body: string;
  isInternal?: boolean;
  attachmentFileIds?: string[];
  createdAt: string;
}

export interface SupportTicket {
  _id: string;
  ticketNumber: string;
  ownerId: string;
  pharmacyNameSnapshot?: string;
  ownerNameSnapshot?: string;
  ownerEmailSnapshot?: string;
  subject: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  assignedAdminId?: { _id: string; fullName: string; email?: string } | null;
  messages: SupportTicketMessage[];
  lastActivityAt: string;
  createdAt: string;
}

export interface SupportTicketListResponse {
  count: number;
  data: SupportTicket[];
  summary?: Record<SupportTicketStatus, number>;
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export const SupportRepo = {
  listHelpArticles: async (
    params: { q?: string; category?: string } = {},
  ): Promise<HttpResult<ApiResponse<HelpArticlesResponse>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<HelpArticlesResponse>>(
      `${BASE_URL}/support/help/articles${toQuery(params)}`,
      { requiredAuthToken: true, token },
    );
  },

  createTicket: async (
    formData: FormData,
  ): Promise<HttpResult<ApiResponse<SupportTicket>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<SupportTicket>>(
      `${BASE_URL}/support/tickets`,
      formData,
      { requiredAuthToken: true, token },
    );
  },

  listMyTickets: async (
    params: Record<string, unknown> = {},
  ): Promise<HttpResult<ApiResponse<SupportTicketListResponse>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<SupportTicketListResponse>>(
      `${BASE_URL}/support/tickets/my${toQuery(params)}`,
      { requiredAuthToken: true, token },
    );
  },

  replyMyTicket: async (
    id: string,
    formData: FormData,
  ): Promise<HttpResult<ApiResponse<SupportTicket>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<SupportTicket>>(
      `${BASE_URL}/support/tickets/my/${id}/reply`,
      formData,
      { requiredAuthToken: true, token },
    );
  },

  listAdminTickets: async (
    params: Record<string, unknown> = {},
  ): Promise<HttpResult<ApiResponse<SupportTicketListResponse>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<SupportTicketListResponse>>(
      `${BASE_URL}/support/tickets${toQuery(params)}`,
      { requiredAuthToken: true, token },
    );
  },

  replyAdminTicket: async (
    id: string,
    formData: FormData,
  ): Promise<HttpResult<ApiResponse<SupportTicket>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<SupportTicket>>(
      `${BASE_URL}/support/tickets/${id}/reply`,
      formData,
      { requiredAuthToken: true, token },
    );
  },

  updateAdminTicket: async (
    id: string,
    payload: {
      status?: SupportTicketStatus;
      priority?: SupportTicketPriority;
      assignedAdminId?: string | null;
    },
  ): Promise<HttpResult<ApiResponse<SupportTicket>>> => {
    const token = await getAccessToken();
    return httpClient.patch<ApiResponse<SupportTicket>>(
      `${BASE_URL}/support/tickets/${id}`,
      payload,
      { requiredAuthToken: true, token },
    );
  },
};
