import { BASE_URL } from "../config";
import { httpClient, HttpResult } from "../utils/http";
import { getAccessToken } from "../utils/helpers/getMyToken";
import { toQuery } from "../utils/helpers/query";
import type { ApiResponse } from "../types/api_interface";
import type {
  CreateUpgradeRequestPayload,
  SubscriptionUpgradeRequest,
  UpdateUpgradeRequestPayload,
  UpgradeRequestListResponse,
} from "../types/upgradeRequest_interface";

export const UpgradeRequestsRepo = {
  create: async (
    payload: CreateUpgradeRequestPayload,
  ): Promise<HttpResult<ApiResponse<SubscriptionUpgradeRequest>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<SubscriptionUpgradeRequest>>(
      `${BASE_URL}/upgrade-requests`,
      payload,
      { requiredAuthToken: true, token },
    );
  },

  listMy: async (
    params: Record<string, unknown> = {},
  ): Promise<HttpResult<ApiResponse<UpgradeRequestListResponse>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<UpgradeRequestListResponse>>(
      `${BASE_URL}/upgrade-requests/my${toQuery(params)}`,
      { requiredAuthToken: true, token },
    );
  },

  cancelMy: async (
    id: string,
    reason?: string,
  ): Promise<HttpResult<ApiResponse<SubscriptionUpgradeRequest>>> => {
    const token = await getAccessToken();
    return httpClient.patch<ApiResponse<SubscriptionUpgradeRequest>>(
      `${BASE_URL}/upgrade-requests/${id}/cancel`,
      reason ? { reason } : {},
      { requiredAuthToken: true, token },
    );
  },

  listAdmin: async (
    params: Record<string, unknown> = {},
  ): Promise<HttpResult<ApiResponse<UpgradeRequestListResponse>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<UpgradeRequestListResponse>>(
      `${BASE_URL}/upgrade-requests${toQuery(params)}`,
      { requiredAuthToken: true, token },
    );
  },

  getAdminById: async (
    id: string,
  ): Promise<HttpResult<ApiResponse<SubscriptionUpgradeRequest>>> => {
    const token = await getAccessToken();
    return httpClient.get<ApiResponse<SubscriptionUpgradeRequest>>(
      `${BASE_URL}/upgrade-requests/${id}`,
      { requiredAuthToken: true, token },
    );
  },

  updateAdmin: async (
    id: string,
    payload: UpdateUpgradeRequestPayload,
  ): Promise<HttpResult<ApiResponse<SubscriptionUpgradeRequest>>> => {
    const token = await getAccessToken();
    return httpClient.patch<ApiResponse<SubscriptionUpgradeRequest>>(
      `${BASE_URL}/upgrade-requests/${id}`,
      payload,
      { requiredAuthToken: true, token },
    );
  },

  fulfillAdmin: async (
    id: string,
    formData: FormData,
  ): Promise<HttpResult<ApiResponse<unknown>>> => {
    const token = await getAccessToken();
    return httpClient.post<ApiResponse<unknown>>(
      `${BASE_URL}/upgrade-requests/${id}/fulfill`,
      formData,
      { requiredAuthToken: true, token },
    );
  },
};
